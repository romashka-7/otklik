package ru.otklik.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "campaign_dispatches")
public class CampaignDispatch {
    public static final int HIGH_PRIORITY_RECIPIENT_LIMIT = 100;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private Long campaignId;
    @Column(nullable = false)
    private UUID idempotencyKey;
    @Column(nullable = false)
    private int recipientCount;

    @Column(name = "scheduled_at", updatable = false)
    private Instant scheduledAt;

    @Embedded
    private CampaignActivitySchedule activitySchedule;

    @Embedded
    private CampaignRecipientTimeZoneSchedule recipientSchedule;

    protected CampaignDispatch() {}

    public CampaignDispatch(Long campaignId, UUID idempotencyKey, int recipientCount, Instant scheduledAt,
                            CampaignActivitySchedule activitySchedule, CampaignRecipientTimeZoneSchedule recipientSchedule) {
        this.campaignId = campaignId;
        this.idempotencyKey = idempotencyKey;
        this.recipientCount = recipientCount;
        this.scheduledAt = scheduledAt;
        this.activitySchedule = activitySchedule;
        this.recipientSchedule = recipientSchedule;
    }

    public UUID getId() { return id; }
    public Long getCampaignId() { return campaignId; }
    public UUID getIdempotencyKey() { return idempotencyKey; }
    public int getRecipientCount() { return recipientCount; }
    public Instant getScheduledAt() { return scheduledAt; }
    public CampaignActivitySchedule getActivitySchedule() { return activitySchedule; }
    public CampaignRecipientTimeZoneSchedule getRecipientSchedule() { return recipientSchedule; }
}
