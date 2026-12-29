package ru.otklik.backend.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import ru.otklik.backend.dto.TemplateDto.*;
import ru.otklik.backend.service.TemplateService;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class TemplateController {
    private final TemplateService service;

    public TemplateController(TemplateService service) {
        this.service = service;
    }

    @PostMapping("/projects/{projectId}/templates")
    @ResponseStatus(HttpStatus.CREATED)
    public Full create(@PathVariable("projectId") long projectId, @Valid @RequestBody Create body) {
        return service.create(projectId, body);
    }

    @GetMapping("/projects/{projectId}/templates")
    public List<Summary> list(@PathVariable("projectId") long projectId,
                              @RequestParam(name = "scope", defaultValue = "all") String scope) {
        return service.list(projectId, scope);
    }

    @GetMapping("/templates/{id}")
    public Full get(@PathVariable("id") long id) {
        return service.get(id);
    }

    @PutMapping("/templates/{id}")
    public Full update(@PathVariable("id") long id, @Valid @RequestBody Update body) {
        return service.update(id, body);
    }

    @DeleteMapping("/templates/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") long id) {
        service.delete(id);
    }

    @PatchMapping("/templates/{id}/visibility")
    public Full visibility(@PathVariable("id") long id, @Valid @RequestBody Visibility body) {
        return service.visibility(id, body);
    }
}
