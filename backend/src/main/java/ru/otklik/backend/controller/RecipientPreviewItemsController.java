package ru.otklik.backend.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import ru.otklik.backend.dto.RecipientPreviewItemsResponse;
import ru.otklik.backend.service.RecipientPreviewSnapshotService;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/campaigns/{campaignId}/recipient-previews")
public class RecipientPreviewItemsController {

    private final RecipientPreviewSnapshotService service;

    public RecipientPreviewItemsController(RecipientPreviewSnapshotService service) {
        this.service = service;
    }

    @GetMapping("/{previewId}/items")
    public ResponseEntity<RecipientPreviewItemsResponse<?>> getItems(
            @PathVariable("campaignId") Long campaignId,
            @PathVariable("previewId") UUID previewId,

            @RequestParam(name = "kind", required = false)
            String kind,
            @RequestParam(name = "page", required = false)
            String page,
            @RequestParam(name = "size", required = false)
            String size
    ) {
        var response = service.getItems(
                campaignId,
                previewId,
                kind,
                page,
                size
        );

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(response);
    }
}