package ru.otklik.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateProjectRequest(
        @NotBlank
        @Size(max = 255, message = "Название проекта должно содержать не более 255 символов")
        String name,
        String description,
        ProjectRecipientRestrictions recipientRestrictions) {}
