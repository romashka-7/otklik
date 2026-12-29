package ru.otklik.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank(message = "Укажите логин")
        @Size(max = 100, message = "Логин должен содержать не более 100 символов")
        String login,

        @NotBlank(message = "Укажите пароль")
        String password
) {
}