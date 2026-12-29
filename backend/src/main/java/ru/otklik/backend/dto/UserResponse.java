package ru.otklik.backend.dto;

import ru.otklik.backend.model.UserRole;

public record UserResponse(
        Long id,
        String login,
        UserRole role) {}