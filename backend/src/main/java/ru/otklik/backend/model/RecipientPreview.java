package ru.otklik.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "recipient_previews")
public class RecipientPreview {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "campaign_id", nullable = false)
    private Long campaignId;

    @Column(name = "project_id", nullable = false)
    private Long projectId;

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    @Column(name = "calculated_at", nullable = false)
    private Instant calculatedAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "access_revision", nullable = false)
    private long accessRevision;

    @Column(name = "accepted_count", nullable = false)
    private long acceptedCount;

    @Column(name = "rejected_count", nullable = false)
    private long rejectedCount;

    protected RecipientPreview() {
    }

    public RecipientPreview(
            Long campaignId,
            Long projectId,
            Long ownerId,
            Instant calculatedAt,
            Instant expiresAt,
            long accessRevision,
            long acceptedCount,
            long rejectedCount
    ) {
        this.campaignId = campaignId;
        this.projectId = projectId;
        this.ownerId = ownerId;
        this.calculatedAt = calculatedAt;
        this.expiresAt = expiresAt;
        this.accessRevision = accessRevision;
        this.acceptedCount = acceptedCount;
        this.rejectedCount = rejectedCount;
    }

    public UUID getId() {
        return id;
    }

    public Long getCampaignId() {
        return campaignId;
    }

    public Long getProjectId() {
        return projectId;
    }

    public Long getOwnerId() {
        return ownerId;
    }

    public Instant getCalculatedAt() {
        return calculatedAt;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public long getAccessRevision() {
        return accessRevision;
    }

    public long getAcceptedCount() {
        return acceptedCount;
    }

    public long getRejectedCount() {
        return rejectedCount;
    }
}