package ru.otklik.backend.dto;

import java.util.List;
import java.util.UUID;

public record RecipientPreviewItemsResponse<T>(
        UUID previewId,
        Long campaignId,
        String kind,
        List<T> items,
        int page,
        int size,
        long totalElements
) {
}