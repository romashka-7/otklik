package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.repository.CampaignRepository;
import ru.otklik.backend.repository.TestEmailJobRepository;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class CampaignTrackingReadService {
    private final CampaignRepository campaigns;
    private final TestEmailJobRepository jobs;
    private final ProjectAccessService access;
    private final CurrentUserService users;

    public CampaignTrackingReadService(CampaignRepository campaigns, TestEmailJobRepository jobs,
                                       ProjectAccessService access, CurrentUserService users) {
        this.campaigns = campaigns;
        this.jobs = jobs;
        this.access = access;
        this.users = users;
    }

    public Statistics statistics(Long campaignId) {
        requireCampaignAccess(campaignId);
        var metrics = jobs.campaignMetrics(campaignId);
        return new Statistics(campaignId, metrics.getSentMessages(), metrics.getUniqueOpenedMessages(),
                metrics.getUniqueClickedMessages(), metrics.getLastSyncedAt());
    }

    public OpeningDynamics openingDynamics(Long campaignId) {
        requireCampaignAccess(campaignId);
        var counts = jobs.campaignOpeningDynamics(campaignId);
        Instant startedAt = counts.getStartedAt();
        Instant asOf = counts.getAsOf();
        List<OpeningDynamicsPoint> points = startedAt == null ? List.of() : List.of(
                openingPoint(startedAt, asOf, 15, counts.getOpenedWithin15Minutes()),
                openingPoint(startedAt, asOf, 30, counts.getOpenedWithin30Minutes()),
                openingPoint(startedAt, asOf, 60, counts.getOpenedWithin60Minutes()));
        return new OpeningDynamics(campaignId, startedAt, asOf, counts.getSentMessages(),
                counts.getUniqueOpenedMessages(), points);
    }

    private OpeningDynamicsPoint openingPoint(Instant startedAt, Instant asOf, int minutes, long opened) {
        return new OpeningDynamicsPoint(minutes, opened, !asOf.isBefore(startedAt.plus(minutes, ChronoUnit.MINUTES)));
    }

    public TestMessage testMessage(Long campaignId, UUID id) {
        validateCampaignId(campaignId);
        var result = jobs.testResult(campaignId, id, users.get().getId()).orElseThrow(this::testNotFound);
        var campaign = campaigns.findById(campaignId).orElseThrow(this::testNotFound);
        access.requireAccess(campaign.getProject().getId());

        Instant opened = result.getFirstOpenedAt();
        Instant clicked = result.getFirstClickedAt();
        var tracking = new TestTracking(result.getTrackingEnabled(), opened != null, clicked != null,
                opened, clicked, result.getLastSyncedAt());
        return new TestMessage(id, campaignId, result.getStatus(), result.getErrorCode(),
                result.getAcceptedAt(), result.getFinishedAt(), tracking);
    }

    private void requireCampaignAccess(Long campaignId) {
        validateCampaignId(campaignId);
        var campaign = campaigns.findById(campaignId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "CAMPAIGN_NOT_FOUND", "Кампания не найдена"));
        access.requireAccess(campaign.getProject().getId());
    }

    private void validateCampaignId(Long campaignId) {
        if (campaignId == null || campaignId <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", "campaignId должен быть положительным");
        }
    }

    private ApiException testNotFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "TEST_MESSAGE_NOT_FOUND", "Тестовое письмо не найдено");
    }

    public record Statistics(Long campaignId, long sentMessages, long uniqueOpenedMessages,
                             long uniqueClickedMessages, Instant lastSyncedAt) {}

    public record OpeningDynamics(Long campaignId, Instant startedAt, Instant asOf, long sentMessages,
                                  long uniqueOpenedMessages, List<OpeningDynamicsPoint> points) {}

    public record OpeningDynamicsPoint(int minutes, long uniqueOpenedMessages, boolean isComplete) {}

    public record TestMessage(UUID testMessageId, Long campaignId, String status, String errorCode,
                              Instant acceptedAt, Instant finishedAt, TestTracking tracking) {}

    public record TestTracking(boolean enabled, boolean opened, boolean clicked,
                               Instant firstOpenedAt, Instant firstClickedAt, Instant lastSyncedAt) {}
}
