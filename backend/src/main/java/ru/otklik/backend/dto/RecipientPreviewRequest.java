package ru.otklik.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.util.List;

public record RecipientPreviewRequest(

        @NotNull(message = "employeeIds обязателен")
        List<
                @NotNull(message = "employeeIds не должен содержать null")
                @Positive(message = "employeeIds должен содержать положительные ID")
                        Long
                > employeeIds,

        @NotNull(message = "departmentIds обязателен")
        List<
                @NotNull(message = "departmentIds не должен содержать null")
                @Positive(message = "departmentIds должен содержать положительные ID")
                        Long
                > departmentIds,

        @NotNull(message = "groupIds обязателен")
        List<
                @NotNull(message = "groupIds не должен содержать null")
                @Positive(message = "groupIds должен содержать положительные ID")
                        Long
                > groupIds,

        @NotNull(message = "includeChildDepartments обязателен")
        Boolean includeChildDepartments,

        @NotNull(message = "filters обязателен")
        @Valid
        RecipientSelectionFilters filters,

        @Min(value = 1, message = "sampleSize должен быть от 1 до 100")
        @Max(value = 100, message = "sampleSize должен быть от 1 до 100")
        Integer sampleSize,

        List<@NotNull(message = "mailGroupEmails не должен содержать null") String> mailGroupEmails,

        List<String> employeeEmails
) {

    public RecipientSelection toSelection() {
        return new RecipientSelection(
                employeeIds,
                departmentIds,
                groupIds,
                includeChildDepartments,
                filters,
                mailGroupEmails,
                employeeEmails
        );
    }

    public int effectiveSampleSize() {
        return sampleSize == null ? 20 : sampleSize;
    }
}
