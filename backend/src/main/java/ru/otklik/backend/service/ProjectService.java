package ru.otklik.backend.service;

import jakarta.transaction.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import ru.otklik.backend.dto.CreateProjectRequest;
import ru.otklik.backend.dto.PageResponse;
import ru.otklik.backend.dto.ProjectRecipientRestrictions;
import ru.otklik.backend.dto.ProjectResponse;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.AppUser;
import ru.otklik.backend.model.Project;
import ru.otklik.backend.model.UserRole;
import ru.otklik.backend.repository.DepartmentRepository;
import ru.otklik.backend.repository.ProjectRepository;
import tools.jackson.databind.JsonNode;

import java.util.HashSet;
import java.util.List;
import java.util.Objects;

@Service
public class ProjectService {

    private final ProjectRepository repository;
    private final CurrentUserService currentUserService;
    private final ProjectAccessService projectAccessService;
    private final DepartmentRepository departments;

    public ProjectService(
            ProjectRepository repository,
            CurrentUserService currentUserService,
            ProjectAccessService projectAccessService,
            DepartmentRepository departments
    ) {
        this.repository = repository;
        this.currentUserService = currentUserService;
        this.projectAccessService = projectAccessService;
        this.departments = departments;
    }

    public PageResponse<ProjectResponse> get(int page, int size) {
        AppUser user = currentUserService.get();

        PageRequest pageRequest = PageRequest.of(
                page,
                size,
                Sort.by("id").ascending()
        );

        Page<Project> projects;

        if (user.getRole() == UserRole.ADMIN) {
            projects = repository.findAll(pageRequest);
        } else {
            projects = repository.findByMembers_Id(
                    user.getId(),
                    pageRequest
            );
        }

        List<ProjectResponse> items = projects.getContent()
                .stream()
                .map(project -> new ProjectResponse(
                        project.getId(),
                        project.getName(),
                        project.getDescription()
                ))
                .toList();

        return new PageResponse<>(
                items,
                projects.getNumber(),
                projects.getSize(),
                projects.getTotalElements()
        );
    }

    @Transactional
    public ProjectResponse create(CreateProjectRequest request) {
        AppUser user = currentUserService.get();

        Project project = new Project(
                request.name(),
                request.description()
        );

        project.assignCreator(user);
        applyRecipientRestrictions(project, user, request.recipientRestrictions());

        Project saved = repository.save(project);

        return new ProjectResponse(
                saved.getId(),
                saved.getName(),
                saved.getDescription()
        );
    }

    private void applyRecipientRestrictions(Project project, AppUser user, ProjectRecipientRestrictions restrictions) {
        if (restrictions == null) {
            return;
        }
        var ids = restrictions.departmentIds();
        boolean hasDepartments = ids != null && !ids.isEmpty();
        if (restrictions.restricted() == null || ids == null
                || restrictions.restricted() != hasDepartments
                || ids.stream().anyMatch(id -> id == null || id <= 0)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PROJECT_RESTRICTIONS",
                    "Для проекта с ограничением укажите разрешённые подразделения. Для проекта без ограничения список должен быть пустым");
        }
        if (!restrictions.restricted()) {
            return;
        }
        if (user.getRole() != UserRole.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PROJECT_RESTRICTIONS_ACCESS_DENIED",
                    "Создать проект с ограничением аудитории может только администратор");
        }
        var uniqueIds = new HashSet<>(ids);
        var allowed = departments.findAllById(uniqueIds);
        if (allowed.size() != uniqueIds.size()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PROJECT_RESTRICTIONS",
                    "Одно или несколько разрешённых подразделений не найдены");
        }
        project.restrictToDepartments(allowed);
    }

    @Transactional
    public ProjectResponse update(Long projectId, JsonNode body) {
        Project project = projectForManagement(projectId);
        if (body == null || !body.isObject() || body.isEmpty()) {
            throw invalidUpdate();
        }

        JsonNode name = body.get("name");
        JsonNode description = body.get("description");
        int knownFields = (name == null ? 0 : 1) + (description == null ? 0 : 1);
        if (body.size() != knownFields
                || (name != null && (!name.isTextual() || name.textValue().isBlank() || name.textValue().length() > 255))
                || (description != null && !description.isNull() && !description.isTextual())) {
            throw invalidUpdate();
        }

        project.updateDetails(name == null ? project.getName() : name.textValue(),
                description == null ? project.getDescription() : description.textValue());
        return new ProjectResponse(project.getId(), project.getName(), project.getDescription());
    }

    @Transactional
    public void delete(Long projectId) {
        Project project = projectForManagement(projectId);
        if (repository.hasActiveEmailJobs(projectId)) {
            throw new ApiException(HttpStatus.CONFLICT, "PROJECT_HAS_ACTIVE_DISPATCHES",
                    "Сначала завершите или отмените активные отправки проекта");
        }
        project.archive();
    }

    private Project projectForManagement(Long projectId) {
        if (projectId <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER",
                    "projectId должен быть положительным");
        }
        AppUser user = currentUserService.get();
        Project project = repository.findByIdForUpdate(projectId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "PROJECT_NOT_FOUND", "Проект не найден"));
        if (user.getRole() != UserRole.ADMIN && !Objects.equals(user.getId(), project.getCreatorId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PROJECT_ACCESS_DENIED",
                    "Изменять или удалять проект может его создатель или администратор");
        }
        return project;
    }

    private ApiException invalidUpdate() {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                "Укажите название проекта или описание. Название должно содержать от 1 до 255 символов");
    }

    public ProjectResponse getById(Long projectId) {
        Project project = repository.findById(projectId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "PROJECT_NOT_FOUND",
                        "Проект не найден"
                ));

        projectAccessService.requireAccess(projectId);

        return new ProjectResponse(
                project.getId(),
                project.getName(),
                project.getDescription()
        );
    }
}
