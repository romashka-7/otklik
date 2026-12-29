package ru.otklik.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.time.LocalDate;
import java.time.LocalTime;

@Embeddable
public record CampaignActivitySchedule(
        @Column(name = "activity_send_date", updatable = false) LocalDate sendDate,
        @Column(name = "activity_time_zone", length = 64, updatable = false) String timeZone,
        @Column(name = "activity_standard_time", updatable = false) LocalTime standardTime
) {}
