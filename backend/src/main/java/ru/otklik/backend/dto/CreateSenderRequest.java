package ru.otklik.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateSenderRequest(
        @NotBlank(message = "Укажите email отправителя")
        @Size(max = 255, message = "email не должен превышать 255 символов")
        String email,

        @Size(max = 255, message = "displayName не должен превышать 255 символов")
        String displayName
) {}
