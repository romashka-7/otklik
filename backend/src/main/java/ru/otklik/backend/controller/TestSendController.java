package ru.otklik.backend.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import ru.otklik.backend.dto.TestSendRequest;
import ru.otklik.backend.dto.TestSendResponse;
import ru.otklik.backend.service.TestSendService;

@RestController
@RequestMapping("/api/v1/campaigns")
public class TestSendController {
    private final TestSendService service;

    public TestSendController(TestSendService service) {
        this.service = service;
    }

    @PostMapping("/{campaignId}/test-send")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public TestSendResponse send(@PathVariable("campaignId") Long campaignId,
                                 @Valid @RequestBody TestSendRequest request) {
        return service.accept(campaignId, request);
    }
}
