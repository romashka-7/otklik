package ru.otklik.backend.scheduler;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import ru.otklik.backend.service.RecipientPreviewCleanupService;

@Component
@ConditionalOnProperty(
        name = "otklik.recipient-preview.cleanup-enabled",
        havingValue = "true",
        matchIfMissing = true
)
public class RecipientPreviewCleanupScheduler {

    private final RecipientPreviewCleanupService service;

    public RecipientPreviewCleanupScheduler(RecipientPreviewCleanupService service) {
        this.service = service;
    }

    @Scheduled(fixedDelayString = "${otklik.recipient-preview.cleanup-delay-ms:60000}",
            initialDelayString = "${otklik.recipient-preview.cleanup-delay-ms:60000}")
    public void cleanup() {
        service.deleteExpiredItems();
    }
}