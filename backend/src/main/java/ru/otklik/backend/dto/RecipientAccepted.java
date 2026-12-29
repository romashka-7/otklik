package ru.otklik.backend.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record RecipientAccepted(
        Long employeeId,
        String fullName,
        String email
) {
    @JsonProperty("recipientType")
    public String recipientType() {
        return employeeId == null ? "MAIL_GROUP" : "EMPLOYEE";
    }
}