package ru.otklik.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.time.LocalDate;
import java.time.LocalTime;

@Embeddable
public record CampaignRecipientTimeZoneSchedule(
        @Column(name = "recipient_send_date", updatable = false) LocalDate sendDate,
        @Column(name = "recipient_local_time", updatable = false) LocalTime localTime
) {}
