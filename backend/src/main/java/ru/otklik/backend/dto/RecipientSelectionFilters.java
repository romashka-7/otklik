package ru.otklik.backend.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RecipientSelectionFilters (
        @Size(max = 255, message = "city не должен превышать 255 символов")
        String city,
        @Pattern(regexp = "[MF]", message = "gender должен быть M или F")
        String gender
) {
    public RecipientSelectionFilters(String city) {
        this(city, null);
    }
}
