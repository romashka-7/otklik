package ru.otklik.backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

public record RecipientRejected(
        Long employeeId,
        String code,
        String message,
        @JsonInclude(JsonInclude.Include.NON_NULL) String email
) {
    public static final String EMPLOYEE_EMAIL_UNAVAILABLE = "EMPLOYEE_EMAIL_UNAVAILABLE";

    public RecipientRejected(Long employeeId, String code, String message) {
        this(employeeId, code, message, null);
    }

    @JsonProperty("recipientType")
    public String recipientType() {
        return employeeId != null || EMPLOYEE_EMAIL_UNAVAILABLE.equals(code) ? "EMPLOYEE" : "MAIL_GROUP";
    }
}
