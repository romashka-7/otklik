package ru.otklik.backend.dto;

import jakarta.validation.constraints.*;
import tools.jackson.databind.JsonNode;
import java.time.Instant;

public final class TemplateDto {
    private TemplateDto() {}

    public record Create(@NotBlank @Size(max = 255) String name,
                         @NotNull String htmlBody, JsonNode editorState,
                         @NotNull Boolean isPublic) {}

    public record Update(@NotBlank @Size(max = 255) String name,
                         @NotNull String htmlBody, JsonNode editorState) {}

    public record Visibility(@NotNull Boolean isPublic) {}

    public record Summary(Long id, Long projectId, String name, boolean isPublic,
                          Long createdBy, Instant createdAt, Instant updatedAt) {}

    public record Full(Long id, Long projectId, String name, String htmlBody,
                       JsonNode editorState, boolean isPublic, Long createdBy,
                       Instant createdAt, Instant updatedAt) {}
}
