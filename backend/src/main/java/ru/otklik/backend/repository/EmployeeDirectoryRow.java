package ru.otklik.backend.repository;

public interface EmployeeDirectoryRow {
    Long getId();
    String getFullName();
    String getEmail();
    Long getDepartmentId();
    String getCity();
}
