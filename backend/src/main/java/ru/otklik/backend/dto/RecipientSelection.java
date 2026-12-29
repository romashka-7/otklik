package ru.otklik.backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.Valid;
import java.util.List;

public record RecipientSelection (
        @NotNull(message = "employeeIds обязателен")
        List<
                @NotNull(message = "employeeIds не должен содержать null")
                @Positive(message = "employeeIds должен содержать положительные ID")
                Long> employeeIds,

        @NotNull(message = "departmentIds обязателен")
        List<
                @NotNull(message = "departmentIds не должен содержать null")
                @Positive(message = "departmentIds должен содержать положительные ID")
                        Long> departmentIds,

        @NotNull(message = "groupIds обязателен")
        List<
                @NotNull(message = "groupIds не должен содержать null")
                @Positive(message = "groupIds должен содержать положительные ID")
                        Long> groupIds,

        @NotNull(message = "includeChildDepartments обязателен")
        Boolean includeChildDepartments,

        @NotNull(message = "filters обязателен")
        @Valid
        RecipientSelectionFilters filters,

        @JsonInclude(JsonInclude.Include.NON_EMPTY)
        List<@NotNull(message = "mailGroupEmails не должен содержать null") String> mailGroupEmails,

        List<String> employeeEmails
) {
    public RecipientSelection {
        if (mailGroupEmails == null) {
            mailGroupEmails = List.of();
        }
        if (employeeEmails == null) {
            employeeEmails = List.of();
        }
    }

    public RecipientSelection(List<Long> employeeIds, List<Long> departmentIds, List<Long> groupIds,
                              Boolean includeChildDepartments, RecipientSelectionFilters filters,
                              List<String> mailGroupEmails) {
        this(employeeIds, departmentIds, groupIds, includeChildDepartments, filters, mailGroupEmails, List.of());
    }

    public static RecipientSelection empty() {
        return new RecipientSelection(
                List.of(),
                List.of(),
                List.of(),
                false,
                new RecipientSelectionFilters(null),
                List.of()
        );
    }
}
