package ru.otklik.backend.dto;

public record CampaignRecipientsResponse (
        Long campaignId,
        RecipientSelection selection
) {}
