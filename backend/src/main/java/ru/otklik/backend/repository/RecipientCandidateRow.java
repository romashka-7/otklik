package ru.otklik.backend.repository;

public interface RecipientCandidateRow {

    Long getEmployeeId();

    Boolean getAvailable();
    Boolean getMasked();
    Boolean getDismissed();
    Boolean getCityMatches();
    Boolean getGenderMatches();
    Boolean getEmailValid();

    String getFullName();
    String getEmail();
}
