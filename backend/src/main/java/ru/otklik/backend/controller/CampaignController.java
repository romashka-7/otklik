package ru.otklik.backend.controller;


import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import ru.otklik.backend.dto.CampaignResponse;
import ru.otklik.backend.dto.CreateCampaignRequest;
import ru.otklik.backend.dto.PageResponse;
import ru.otklik.backend.dto.PaginationParams;
import ru.otklik.backend.service.CampaignService;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class CampaignController {
    private final CampaignService service;

    public CampaignController(CampaignService service) {
        this.service = service;
    }

    @PostMapping("/projects/{projectId}/campaigns")
    @ResponseStatus(HttpStatus.CREATED)
    public CampaignResponse create(
            @Valid @RequestBody CreateCampaignRequest request, @PathVariable("projectId") Long projectId) {
        return service.create(projectId, request);
    }

    @GetMapping("/campaigns/{campaignId}")
    @ResponseStatus(HttpStatus.OK)
    public CampaignResponse getById(@PathVariable("campaignId") Long campaignId) {
        return service.getById(campaignId);
    }


    @GetMapping("/projects/{projectId}/campaigns")
    @ResponseStatus(HttpStatus.OK)
    public PageResponse<CampaignResponse> get(
            @PathVariable("projectId") Long projectId,
            @RequestParam(name = "page", required = false) String page,
            @RequestParam(name = "size", required = false) String size
    ) {
        PaginationParams params = PaginationParams.parse(page, size);

        return service.get(projectId, params.page(), params.size());
    }

    @DeleteMapping("/campaigns/{campaignId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("campaignId") Long campaignId) {
        service.delete(campaignId);
    }

    @PutMapping("/campaigns/{campaignId}")
    @ResponseStatus(HttpStatus.OK)
    public CampaignResponse update(
            @PathVariable("campaignId") Long campaignId, @Valid @RequestBody CreateCampaignRequest request) {
        return service.update(campaignId, request);
    }
}
