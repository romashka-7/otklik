package ru.otklik.backend.controller;

import jakarta.validation.Valid;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import ru.otklik.backend.dto.CampaignScheduleRequest;
import ru.otklik.backend.service.CampaignDispatchService;

import java.util.UUID;
import java.util.function.Supplier;

@RestController
@RequestMapping("/api/v1")
public class CampaignDispatchController {
    private final CampaignDispatchService dispatches;

    public CampaignDispatchController(CampaignDispatchService dispatches) {
        this.dispatches = dispatches;
    }

    @PostMapping("/campaigns/{campaignId}/send")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public CampaignDispatchService.Launch send(
            @PathVariable Long campaignId,
            @RequestHeader("Idempotency-Key") UUID key) {
        return submit(() -> dispatches.launch(campaignId, key, null));
    }

    @PostMapping("/campaigns/{campaignId}/schedule")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public CampaignDispatchService.Launch schedule(
            @PathVariable Long campaignId,
            @RequestHeader("Idempotency-Key") UUID key,
            @Valid @RequestBody CampaignScheduleRequest request) {
        return submit(() -> dispatches.schedule(campaignId, key, request));
    }

    @PostMapping("/campaigns/{campaignId}/dispatch-preview")
    public CampaignDispatchService.DispatchPreview preview(
            @PathVariable Long campaignId,
            @Valid @RequestBody CampaignScheduleRequest request) {
        return dispatches.preview(campaignId, request);
    }

    private CampaignDispatchService.Launch submit(Supplier<CampaignDispatchService.Launch> operation) {
        try {
            return operation.get();
        } catch (PessimisticLockingFailureException concurrentUpdate) {
            return operation.get();
        }
    }

    @PostMapping("/campaigns/{campaignId}/cancel")
    public CampaignDispatchService.Progress cancel(@PathVariable Long campaignId) {
        return dispatches.cancel(campaignId);
    }

    @GetMapping("/dispatches/{dispatchId}")
    public CampaignDispatchService.Progress progress(@PathVariable UUID dispatchId) {
        return dispatches.progress(dispatchId);
    }
}
