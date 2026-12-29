package ru.otklik.backend.scheduler;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import ru.otklik.backend.service.TestEmailDispatchService;

@Component
@ConditionalOnProperty(name = "otklik.test-email.worker-enabled", havingValue = "true", matchIfMissing = true)
public class TestEmailScheduler {
    private final TestEmailDispatchService service;

    public TestEmailScheduler(TestEmailDispatchService service) {
        this.service = service;
    }

    @Scheduled(fixedDelayString = "${otklik.test-email.poll-delay-ms:1000}")
    public void tick() {
        service.processNext();
    }
}
