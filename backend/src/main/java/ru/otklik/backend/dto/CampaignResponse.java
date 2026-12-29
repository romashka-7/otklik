package ru.otklik.backend.dto;

import ru.otklik.backend.model.Sendmode;
import tools.jackson.databind.JsonNode;

import java.time.Instant;

public record CampaignResponse (
        Long projectId,
        Long id,
        String name,
        String subject,
        String htmlBody,
        JsonNode editorState,
        Sendmode sendMode,
        String status,
        Instant createdAt,
        Instant updatedAt,
        Long senderId
){}
