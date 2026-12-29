package ru.otklik.backend.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import ru.otklik.backend.dto.CreateRecipientGroupRequest;
import ru.otklik.backend.dto.GroupResponse;
import ru.otklik.backend.service.RecipientGroupService;

@RestController
@RequestMapping("/api/v1/projects/{projectId}/groups")
public class RecipientGroupController {
    private final RecipientGroupService groups;

    public RecipientGroupController(RecipientGroupService groups) {
        this.groups = groups;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GroupResponse create(@PathVariable("projectId") Long projectId,
                                @Valid @RequestBody CreateRecipientGroupRequest request) {
        return groups.create(projectId, request);
    }

    @DeleteMapping("/{groupId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("projectId") Long projectId, @PathVariable("groupId") Long groupId) {
        groups.delete(projectId, groupId);
    }
}
