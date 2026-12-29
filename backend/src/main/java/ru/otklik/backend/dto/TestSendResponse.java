package ru.otklik.backend.dto;

import java.util.UUID;

public record TestSendResponse(
        UUID testMessageId,
        String status
) {}
