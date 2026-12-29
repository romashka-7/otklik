package ru.otklik.backend.dto;

import java.time.Instant;

public record CampaignReportItem(
        long campaignId,
        String name,
        String status,
        Instant firstSentAt,
        Instant reportAt,
        long sentMessages,
        long failedMessages,
        long cancelledMessages,
        long uniqueOpenedMessages,
        long uniqueClickedMessages
) {}
