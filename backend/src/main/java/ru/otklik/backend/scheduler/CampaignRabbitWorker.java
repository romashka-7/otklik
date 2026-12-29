package ru.otklik.backend.scheduler;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.ImmediateRequeueAmqpException;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import ru.otklik.backend.config.CampaignRabbitConfig;
import ru.otklik.backend.repository.TestEmailJobRepository;
import ru.otklik.backend.service.TestEmailDispatchService;
import ru.otklik.backend.service.TestEmailJobService;

import ru.otklik.backend.service.CampaignRateLimiter;

import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

@Component
@ConditionalOnProperty(name = "otklik.campaign.rabbit-enabled", havingValue = "true")
public class CampaignRabbitWorker {
    private static final Logger log = LoggerFactory.getLogger(CampaignRabbitWorker.class);

    private final RabbitTemplate rabbit;
    private final TestEmailJobRepository repository;
    private final TestEmailDispatchService dispatch;
    private final TestEmailJobService jobs;
    private final Runnable beforeSmtp;

    public CampaignRabbitWorker(RabbitTemplate rabbit, TestEmailJobRepository repository,
                                TestEmailDispatchService dispatch, TestEmailJobService jobs,
                                Optional<CampaignRateLimiter> limiter) {
        this.rabbit = rabbit;
        this.repository = repository;
        this.dispatch = dispatch;
        this.jobs = jobs;
        this.beforeSmtp = limiter.<Runnable>map(rateLimiter -> rateLimiter::awaitPermit).orElse(() -> {});
    }

    @Scheduled(fixedDelayString = "${otklik.campaign.rabbit-poll-delay-ms:1000}",
               scheduler = "campaignRabbitScheduler")
    public void publish() {
        jobs.markStaleUnknown();
        for (var job : repository.findPendingPublications()) {
            UUID id = job.getId();
            var correlation = new CorrelationData();
            rabbit.convertAndSend("", CampaignRabbitConfig.QUEUE, id.toString(), message -> {
                message.getMessageProperties().setMessageId(id.toString());
                message.getMessageProperties().setDeliveryMode(MessageDeliveryMode.PERSISTENT);
                message.getMessageProperties().setPriority(job.getHighPriority() ? 2 : 1);
                return message;
            }, correlation);

            try {
                if (!correlation.getFuture().get(5, TimeUnit.SECONDS).isAck() || correlation.getReturned() != null) {
                    log.warn("RabbitMQ did not accept email job {}", id);
                    return;
                }
                repository.markRabbitPublished(id);
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                return;
            } catch (ExecutionException | TimeoutException exception) {
                log.warn("Could not confirm RabbitMQ publication for email job {}", id);
                return;
            }
        }
    }

    @RabbitListener(queues = CampaignRabbitConfig.QUEUE)
    public void receive(String jobId) {
        UUID id;
        try {
            id = UUID.fromString(jobId);
        } catch (IllegalArgumentException invalidId) {
            throw new AmqpRejectAndDontRequeueException("Invalid email job ID", invalidId);
        }
        try {
            dispatch.processCampaignJob(id, beforeSmtp);
        } catch (CampaignRateLimiter.Unavailable unavailable) {
            try {
                TimeUnit.SECONDS.sleep(1);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
            }
            throw new ImmediateRequeueAmqpException("Waiting for a campaign rate permit", unavailable);
        }
    }
}
