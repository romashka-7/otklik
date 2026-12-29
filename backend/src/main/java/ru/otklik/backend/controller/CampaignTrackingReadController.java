package ru.otklik.backend.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.otklik.backend.service.CampaignTrackingReadService;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/campaigns/{campaignId}")
public class CampaignTrackingReadController {
    private final CampaignTrackingReadService service;

    public CampaignTrackingReadController(CampaignTrackingReadService service) {
        this.service = service;
    }

    @GetMapping("/statistics")
    public CampaignTrackingReadService.Statistics statistics(@PathVariable("campaignId") Long campaignId) {
        return service.statistics(campaignId);
    }

    @GetMapping("/statistics/opening-dynamics")
    public CampaignTrackingReadService.OpeningDynamics openingDynamics(@PathVariable("campaignId") Long campaignId) {
        return service.openingDynamics(campaignId);
    }

    @GetMapping("/test-messages/{testMessageId}")
    public ResponseEntity<CampaignTrackingReadService.TestMessage> testMessage(
            @PathVariable("campaignId") Long campaignId,
            @PathVariable("testMessageId") UUID testMessageId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(service.testMessage(campaignId, testMessageId));
    }
}
