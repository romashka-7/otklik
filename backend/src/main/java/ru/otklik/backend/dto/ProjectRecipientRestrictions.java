package ru.otklik.backend.dto;

import java.util.List;

public record ProjectRecipientRestrictions(Boolean restricted, List<Long> departmentIds) {}
