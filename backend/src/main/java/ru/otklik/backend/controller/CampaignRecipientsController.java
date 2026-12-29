package ru.otklik.backend.controller;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.otklik.backend.dto.CampaignRecipientsResponse;
import ru.otklik.backend.dto.RecipientSelection;
import ru.otklik.backend.service.CampaignRecipientsService;

@RestController
@RequestMapping("/api/v1/campaigns/{campaignId}/recipients")
public class CampaignRecipientsController {
    private final CampaignRecipientsService service;

    public CampaignRecipientsController(CampaignRecipientsService service) {
        this.service = service;
    }

    @GetMapping
    public CampaignRecipientsResponse get(@PathVariable("campaignId") Long campaignId) {
        return service.get(campaignId);
    }

    @PutMapping
    public CampaignRecipientsResponse replace(
            @PathVariable("campaignId") Long campaignId,
            @Valid @RequestBody RecipientSelection selection
    ) {
        return service.replace(campaignId, selection);
    }
}