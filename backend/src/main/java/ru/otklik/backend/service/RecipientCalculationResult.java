package ru.otklik.backend.service;

import ru.otklik.backend.dto.RecipientAccepted;
import ru.otklik.backend.dto.RecipientRejected;

import java.util.List;

public record RecipientCalculationResult(
        List<RecipientAccepted> accepted,
        List<RecipientRejected> rejected
) {

    public RecipientCalculationResult {
        accepted = List.copyOf(accepted);
        rejected = List.copyOf(rejected);
    }

    public long candidateCount() {
        return (long) accepted.size() + rejected.size();
    }
}