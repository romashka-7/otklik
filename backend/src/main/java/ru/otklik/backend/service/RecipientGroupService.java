package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.CreateRecipientGroupRequest;
import ru.otklik.backend.dto.GroupResponse;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.MailingGroup;
import ru.otklik.backend.repository.EmployeeRepository;
import ru.otklik.backend.repository.MailingGroupRepository;
import ru.otklik.backend.repository.ProjectRepository;
import ru.otklik.backend.repository.sql.RecipientDirectorySql;
import tools.jackson.databind.ObjectMapper;

import java.util.LinkedHashSet;

@Service
public class RecipientGroupService {
    private final ProjectRepository projects;
    private final EmployeeRepository employees;
    private final MailingGroupRepository groups;
    private final ProjectAccessService access;
    private final ObjectMapper json;

    public RecipientGroupService(ProjectRepository projects, EmployeeRepository employees,
                                 MailingGroupRepository groups, ProjectAccessService access, ObjectMapper json) {
        this.projects = projects;
        this.employees = employees;
        this.groups = groups;
        this.access = access;
        this.json = json;
    }

    @Transactional
    public GroupResponse create(Long projectId, CreateRecipientGroupRequest request) {
        lockAccessibleProject(projectId);
        var employeeIds = new LinkedHashSet<>(request.employeeIds());
        var groupIds = new LinkedHashSet<>(request.groupIds());
        String employeeIdsJson = json.writeValueAsString(employeeIds);
        String groupIdsJson = json.writeValueAsString(groupIds);

        if (!employeeIds.isEmpty()) {
            var candidates = employees.findRecipientCandidates(
                    projectId, employeeIdsJson, "[]", false, "", null, RecipientDirectorySql.emailPattern());
            if (candidates.size() != employeeIds.size() || candidates.stream().anyMatch(row ->
                    !row.getAvailable() || row.getDismissed() || row.getMasked())) {
                throw invalidMembers();
            }
        }
        if (!groupIds.isEmpty() && groups.countSelectedAvailableGroups(projectId, groupIdsJson, "") != groupIds.size()) {
            throw invalidMembers();
        }

        var group = groups.saveAndFlush(new MailingGroup(projectId, request.name().strip()));
        groups.insertMembers(group.getId(), employeeIdsJson, groupIdsJson);
        return new GroupResponse(group.getId(), group.getName());
    }

    @Transactional
    public void delete(Long projectId, Long groupId) {
        lockAccessibleProject(projectId);
        if (groups.softDelete(projectId, groupId) == 0) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "GROUP_NOT_FOUND",
                    "Группа не найдена в проекте"
            );
        }
    }

    private void lockAccessibleProject(Long projectId) {
        // Creation and deletion share this lock so a group cannot be nested while it is being removed.
        projects.findByIdForUpdate(projectId).orElseThrow(() ->
                new ApiException(
                        HttpStatus.NOT_FOUND,
                        "PROJECT_NOT_FOUND",
                        "Проект не найден"
                ));
        access.requireAccess(projectId);
    }

    private ApiException invalidMembers() {
        return new ApiException(
                HttpStatus.BAD_REQUEST,
                "INVALID_GROUP_MEMBERS",
                "Выбраны отсутствующие или недоступные сотрудники либо группы"
        );
    }
}
