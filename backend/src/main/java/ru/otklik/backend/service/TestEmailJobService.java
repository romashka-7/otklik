package ru.otklik.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.TestEmailJob;
import ru.otklik.backend.repository.AppUserRepository;
import ru.otklik.backend.repository.TestEmailJobRepository;
import ru.otklik.backend.service.TestEmailService.PreparedContent;
import ru.otklik.backend.tracking.OpenPixel;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class TestEmailJobService {
    @Value("${otklik.campaign.rabbit-enabled:false}")
    private boolean rabbitEnabled;

    private final TestEmailJobRepository repository;
    private final AppUserRepository users;

    public TestEmailJobService(TestEmailJobRepository repository, AppUserRepository users) {
        this.repository = repository;
        this.users = users;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public UUID enqueue(Long userId, Long campaignId, String to, PreparedContent content) {
        return enqueue(userId, campaignId, to, content, false);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public UUID enqueue(Long userId, Long campaignId, String to, PreparedContent content, boolean trackingEnabled) {
        users.findActiveForTestEmailUpdate(userId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED,
                        "UNAUTHORIZED",
                        "Аккаунт недоступен"
                ));
        if (repository.countRecentlyAccepted(userId) >= 10) {
            throw new ApiException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "TOO_MANY_REQUESTS",
                    "Можно принять не более 10 тестовых писем за 60 секунд"
            );
        }
        String openCode = trackingEnabled ? OpenPixel.newCode() : null;

        TestEmailJob job = new TestEmailJob(
                userId,
                campaignId,
                to,
                content.fromEmail(),
                content.fromName(),
                content.subject(),
                content.htmlBody(),
                openCode
        );

        return repository.saveAndFlush(job).getId();
    }

    @Transactional
    public Optional<Job> claim() {
        return (rabbitEnabled ? repository.findNextTestJobForUpdate() : repository.findNextQueuedForUpdate())
                .map(this::claimLocked);
    }

    @Transactional
    public Optional<Job> claimCampaignJob(UUID id) {
        return repository.findCampaignJobForUpdate(id).map(this::claimLocked);
    }

    private Job claimLocked(TestEmailJob entity) {
        Job snapshot = new Job(
                entity.getId(),
                entity.getRecipient(),
                entity.getFromEmail(),
                entity.getFromName(),
                entity.getSubject(),
                entity.getHtmlBody(),
                entity.getOpenCode(),
                entity.getBlindRecipients() == null ? List.of() : List.copyOf(entity.getBlindRecipients())
        );
        if (repository.markSending(entity.getId()) != 1) {
            throw new IllegalStateException("Не удалось забрать заблокированное задание");
        }
        return snapshot;
    }

    @Transactional
    public void releaseCampaignJob(UUID id) {
        if (repository.releaseCampaignJob(id) != 1) {
            throw new IllegalStateException("Cannot release email job " + id);
        }
    }

    @Transactional
    public void finish(UUID id, boolean success) {
        int changed = repository.finish(id, success ? "SENT" : "FAILED", success ? null : "SMTP_SEND_FAILED");
        if (changed != 1) {
            throw new IllegalStateException("Не удалось сохранить результат задания " + id);
        }
    }

    @Transactional
    public void failTrackingSetup(UUID id) {
        int changed = repository.finish(id, "FAILED", "TRACKING_SETUP_FAILED");

        if (changed != 1) {
            throw new IllegalStateException(
                    "Не удалось сохранить ошибку настройки трекинга для задания " + id
            );
        }
    }

    @Transactional
    public void markStaleUnknown() {
        repository.markStaleUnknown();
    }

    public record Job(UUID id, String to, String fromEmail, String fromName,
            String subject, String htmlBody, String openCode, List<String> blindRecipients
    ) {
        public Job(UUID id, String to, String fromEmail, String fromName,
                   String subject, String htmlBody, String openCode) {
            this(id, to, fromEmail, fromName, subject, htmlBody, openCode, List.of());
        }
    }

}


