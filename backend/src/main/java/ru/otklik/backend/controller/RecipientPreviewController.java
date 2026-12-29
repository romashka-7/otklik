package ru.otklik.backend.controller;

import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.otklik.backend.dto.RecipientPreviewRequest;
import ru.otklik.backend.dto.RecipientPreviewResponse;
import ru.otklik.backend.service.RecipientPreviewService;

@RestController
@RequestMapping("/api/v1/campaigns/{campaignId}/recipients")
public class RecipientPreviewController {

    private final RecipientPreviewService service;

    public RecipientPreviewController(
            RecipientPreviewService service
    ) {
        this.service = service;
    }

    @PostMapping("/preview")
    public ResponseEntity<RecipientPreviewResponse> preview(
            @PathVariable("campaignId") Long campaignId,
            @Valid @RequestBody RecipientPreviewRequest request
    ) {
        RecipientPreviewResponse response = service.preview(
                campaignId,
                request
        );

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(response);
    }
}