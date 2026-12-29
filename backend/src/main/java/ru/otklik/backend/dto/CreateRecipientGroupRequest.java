package ru.otklik.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CreateRecipientGroupRequest(
        @NotBlank @Size(max = 255) String name,
        @NotNull List<@NotNull @Positive Long> employeeIds,
        @NotNull List<@NotNull @Positive Long> groupIds
) {}
