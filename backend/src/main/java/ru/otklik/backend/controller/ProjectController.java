package ru.otklik.backend.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import ru.otklik.backend.dto.CreateProjectRequest;
import ru.otklik.backend.dto.PageResponse;
import ru.otklik.backend.dto.PaginationParams;
import ru.otklik.backend.dto.ProjectResponse;
import tools.jackson.databind.JsonNode;
import ru.otklik.backend.service.ProjectService;


@RestController
@RequestMapping("/api/v1/projects")
public class ProjectController {
    private final ProjectService service;

    public ProjectController(ProjectService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectResponse create(
            @Valid @RequestBody CreateProjectRequest request) {
        return service.create(request);
    }

    @GetMapping
    @ResponseStatus(HttpStatus.OK)
    public PageResponse<ProjectResponse> get(
            @RequestParam(name = "page", required = false) String page,
            @RequestParam(name = "size", required = false) String size
    ) {
        PaginationParams params = PaginationParams.parse(page, size);

        return service.get(params.page(), params.size());
    }

    @PatchMapping("/{projectId}")
    public ProjectResponse update(@PathVariable("projectId") Long projectId, @RequestBody JsonNode body) {
        return service.update(projectId, body);
    }

    @DeleteMapping("/{projectId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("projectId") Long projectId) {
        service.delete(projectId);
    }

    @GetMapping("/{projectId}")
    public ProjectResponse getById(
            @PathVariable("projectId") Long projectId
    ) {
        return service.getById(projectId);
    }

}
