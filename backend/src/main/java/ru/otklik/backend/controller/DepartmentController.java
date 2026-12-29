package ru.otklik.backend.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.otklik.backend.dto.DepartmentResponse;
import ru.otklik.backend.service.DepartmentService;

import java.util.List;

@RestController
@RequestMapping("/api/v1/projects/{projectId}/departments")
public class DepartmentController {

    private final DepartmentService service;

    public DepartmentController(DepartmentService service) {
        this.service = service;
    }

    @GetMapping
    public List<DepartmentResponse> get(
            @PathVariable("projectId") Long projectId
    ) {
        return service.getByProject(projectId);
    }
}