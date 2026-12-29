package ru.otklik.backend.dto;

public record ApiError(
        String code,
        String message
) {
}