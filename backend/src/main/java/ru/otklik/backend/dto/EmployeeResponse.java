package ru.otklik.backend.dto;

public record EmployeeResponse (
        Long id,
        String fullName,
        String email,
        Long departmentId,
        String city
){}
