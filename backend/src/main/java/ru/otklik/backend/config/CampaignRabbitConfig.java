package ru.otklik.backend.config;

import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "otklik.campaign.rabbit-enabled", havingValue = "true")
public class CampaignRabbitConfig {
    public static final String QUEUE = "otklik.campaign.email.v1";

    @Bean(defaultCandidate = false)
    ThreadPoolTaskScheduler campaignRabbitScheduler() {
        var scheduler = new ThreadPoolTaskScheduler();
        scheduler.setThreadNamePrefix("campaign-rabbit-");
        return scheduler;
    }

    @Bean
    Queue campaignEmailQueue() {
        return QueueBuilder.durable(QUEUE)
                .withArgument("x-queue-type", "classic")
                .maxPriority(2)
                .build();
    }
}
