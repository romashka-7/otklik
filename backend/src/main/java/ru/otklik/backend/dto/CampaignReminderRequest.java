package ru.otklik.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import ru.otklik.backend.model.ReminderAudience;

import java.time.Instant;

public record CampaignReminderRequest(
        @NotBlank @Size(max = 255) String name,
        @NotBlank @Size(max = 255) String subject,
        @NotBlank String htmlBody,
        @NotNull Instant scheduledAt,
        ReminderAudience audience
) {}
