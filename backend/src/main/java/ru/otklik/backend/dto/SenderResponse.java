package ru.otklik.backend.dto;

public record SenderResponse(
        Long id,
        String email,
        String displayName) {}