package ru.otklik.backend.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record RecipientPreviewResponse(
        UUID previewId,
        Instant expiresAt,
        Long campaignId,
        Instant calculatedAt,
        long candidateCount,
        long acceptedCount,
        long rejectedCount,
        List<RecipientAccepted> accepted,
        List<RecipientRejected> rejected,
        List<RecipientRejectionSummary> rejectionSummary,
        boolean acceptedTruncated,
        boolean rejectedTruncated
) {
}