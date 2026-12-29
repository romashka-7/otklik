package ru.otklik.backend.controller;


import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.ResponseStatus;
import ru.otklik.backend.dto.CreateSenderRequest;
import ru.otklik.backend.dto.SenderResponse;
import ru.otklik.backend.service.SenderService;

import java.util.List;

@RestController
@RequestMapping("/api/v1/projects/{projectId}/senders")
public class SenderController {
    private final SenderService service;

    public SenderController(SenderService service){
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SenderResponse create(@PathVariable("projectId") Long projectId,
                                 @Valid @RequestBody CreateSenderRequest request) {
        return service.create(projectId, request);
    }

    @GetMapping
    public List<SenderResponse> get(@PathVariable("projectId") Long projectId){
        return service.getByProject(projectId);
    }

}
