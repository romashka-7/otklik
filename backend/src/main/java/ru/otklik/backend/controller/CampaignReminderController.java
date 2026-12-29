package ru.otklik.backend.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import ru.otklik.backend.dto.CampaignReminderRequest;
import ru.otklik.backend.service.CampaignReminderService;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/campaigns/{campaignId}")
public class CampaignReminderController {
    private final CampaignReminderService reminders;

    public CampaignReminderController(CampaignReminderService reminders) {
        this.reminders = reminders;
    }

    @PostMapping("/reminders")
    @ResponseStatus(HttpStatus.CREATED)
    public CampaignReminderService.Reminder create(
            @PathVariable("campaignId") Long campaignId,
            @RequestHeader("Idempotency-Key") UUID key,
            @Valid @RequestBody CampaignReminderRequest request) {
        return reminders.create(campaignId, key, request);
    }

    @GetMapping("/reminders")
    public List<CampaignReminderService.Reminder> list(@PathVariable("campaignId") Long campaignId) {
        return reminders.list(campaignId);
    }

    @PostMapping("/series/cancel")
    public CampaignReminderService.SeriesCancellation cancelSeries(@PathVariable("campaignId") Long campaignId) {
        return reminders.cancelSeries(campaignId);
    }
}
