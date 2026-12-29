package ru.otklik.backend.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record TestSendRequest(
        @NotBlank(message = "Укажите получателя")
        @Email(message = "Некорректный email получателя")
        @Size(max = 255, message = "Email не должен превышать 255 символов")
        String to,

        @Positive(message = "previewEmployeeId должен быть положительным")
        Long previewEmployeeId,

        Boolean trackingEnabled
) {
        public TestSendRequest(String to, Long previewEmployeeId) {
                this(to, previewEmployeeId, false);
        }
}
