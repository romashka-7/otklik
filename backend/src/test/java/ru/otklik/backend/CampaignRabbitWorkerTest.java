package ru.otklik.backend;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.MessagePostProcessor;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import ru.otklik.backend.config.CampaignRabbitConfig;
import ru.otklik.backend.repository.TestEmailJobRepository;
import ru.otklik.backend.scheduler.CampaignRabbitWorker;
import ru.otklik.backend.service.TestEmailDispatchService;
import ru.otklik.backend.service.TestEmailJobService;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class CampaignRabbitWorkerTest {
    private final RabbitTemplate rabbit = mock(RabbitTemplate.class);
    private final TestEmailJobRepository repository = mock(TestEmailJobRepository.class);
    private final TestEmailDispatchService dispatch = mock(TestEmailDispatchService.class);
    private final CampaignRabbitWorker worker = new CampaignRabbitWorker(
            rabbit, repository, dispatch, mock(TestEmailJobService.class), Optional.empty());

    @Test
    void confirmsHighPriorityPublication() {
        UUID id = pendingJob(true, true, 2);
        worker.publish();
        verify(repository).markRabbitPublished(id);
    }

    @Test
    void leavesRejectedPublicationPending() {
        UUID id = pendingJob(false, false, 1);
        worker.publish();
        verify(repository, never()).markRabbitPublished(id);
    }

    @Test
    void consumesByJobId() {
        UUID id = UUID.randomUUID();
        worker.receive(id.toString());
        verify(dispatch).processCampaignJob(eq(id), any(Runnable.class));
    }

    private UUID pendingJob(boolean highPriority, boolean acknowledged, int expectedPriority) {
        UUID id = UUID.randomUUID();
        var pending = mock(TestEmailJobRepository.PendingPublication.class);
        when(pending.getId()).thenReturn(id);
        when(pending.getHighPriority()).thenReturn(highPriority);
        when(repository.findPendingPublications()).thenReturn(List.of(pending));

        doAnswer(invocation -> {
            MessagePostProcessor postProcessor = invocation.getArgument(3);
            var properties = postProcessor.postProcessMessage(new Message(new byte[0])).getMessageProperties();
            assertEquals(expectedPriority, properties.getPriority());
            assertEquals(MessageDeliveryMode.PERSISTENT, properties.getDeliveryMode());
            CorrelationData correlation = invocation.getArgument(4);
            correlation.getFuture().complete(new CorrelationData.Confirm(acknowledged, null));
            return null;
        }).when(rabbit).convertAndSend(eq(""), eq(CampaignRabbitConfig.QUEUE), eq(id.toString()),
                any(MessagePostProcessor.class), any(CorrelationData.class));
        return id;
    }
}
