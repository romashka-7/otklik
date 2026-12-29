package ru.otklik.backend.dto;


import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import ru.otklik.backend.model.Sendmode;
import tools.jackson.databind.JsonNode;

public record CreateCampaignRequest(
        @NotBlank(message = "Название кампании не должно быть пустым")
        @Size(max = 255, message = "Название кампании должно содержать не более 255 символов")
        String name,

        @Size(max = 255, message = "Тема письма должна содержать не более 255 символов")
        String subject,
        String htmlBody,
        JsonNode editorState,
        Sendmode sendMode,
        Long senderId
) {}
