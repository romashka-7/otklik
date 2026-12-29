package ru.otklik.backend.dto;

import com.fasterxml.jackson.annotation.JsonFormat;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

public record CampaignScheduleRequest(
        Instant scheduledAt,
        String mode,
        LocalDate sendDate,
        String timeZone,
        LocalTime standardTime,
        @JsonFormat(pattern = "HH:mm") LocalTime localTime
) {}
