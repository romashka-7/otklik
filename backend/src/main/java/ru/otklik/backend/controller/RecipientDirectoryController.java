package ru.otklik.backend.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import ru.otklik.backend.dto.EmployeeResponse;
import ru.otklik.backend.dto.GroupResponse;
import ru.otklik.backend.dto.PageResponse;
import ru.otklik.backend.dto.RecipientFilterOptionResponse;
import ru.otklik.backend.service.RecipientDirectoryService;

@RestController
@RequestMapping("/api/v1/projects/{projectId}")
public class RecipientDirectoryController {
    private final RecipientDirectoryService service;

    public RecipientDirectoryController(RecipientDirectoryService service) {
        this.service = service;
    }

    @GetMapping("/employees")
    public PageResponse<EmployeeResponse> getEmployees(
            @PathVariable("projectId") Long projectId,

            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "departmentId", required = false) Long departmentId,
            @RequestParam(name = "includeChildDepartments", defaultValue = "false") boolean includeChildDepartments,

            @RequestParam(name = "city", required = false) String city,
            @RequestParam(name = "gender", required = false) String gender,
            @RequestParam(name = "page", required = false) String page,
            @RequestParam(name = "size", required = false) String size
    ) {
        return service.getEmployees(
                projectId,
                q,
                departmentId,
                includeChildDepartments,
                city,
                gender,
                page,
                size
        );
    }

    @GetMapping("/recipient-filter-options")
    public PageResponse<RecipientFilterOptionResponse> getFilterOptions(
            @PathVariable("projectId") Long projectId,

            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "page", required = false) String page,
            @RequestParam(name = "size", required = false) String size
    ) {
        return service.getFilterOptions(
                projectId,
                q,
                page,
                size
        );
    }

    @GetMapping("/groups")
    public PageResponse<GroupResponse> getGroups(
            @PathVariable("projectId") Long projectId,

            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "page", required = false) String page,
            @RequestParam(name = "size", required = false) String size
    ) {
        return service.getGroups(
                projectId,
                q,
                page,
                size
        );
    }
}
