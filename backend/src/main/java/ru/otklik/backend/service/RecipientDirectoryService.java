package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.EmployeeResponse;
import ru.otklik.backend.dto.GroupResponse;
import ru.otklik.backend.dto.PageResponse;
import ru.otklik.backend.dto.PaginationParams;
import ru.otklik.backend.dto.RecipientFilterOptionResponse;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.repository.DepartmentRepository;
import ru.otklik.backend.repository.EmployeeRepository;
import ru.otklik.backend.repository.ProjectRepository;
import ru.otklik.backend.repository.sql.RecipientDirectorySql;
import ru.otklik.backend.repository.MailingGroupRepository;

@Service
public class RecipientDirectoryService {

    private final ProjectRepository projectRepository;
    private final ProjectAccessService projectAccessService;
    private final DepartmentRepository departmentRepository;
    private final EmployeeRepository employeeRepository;
    private final MailingGroupRepository mailingGroupRepository;

    public RecipientDirectoryService(
            ProjectRepository projectRepository,
            ProjectAccessService projectAccessService,
            DepartmentRepository departmentRepository,
            EmployeeRepository employeeRepository,
            MailingGroupRepository mailingGroupRepository
    ) {
        this.projectRepository = projectRepository;
        this.projectAccessService = projectAccessService;
        this.departmentRepository = departmentRepository;
        this.employeeRepository = employeeRepository;
        this.mailingGroupRepository = mailingGroupRepository;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public PageResponse<EmployeeResponse> getEmployees(
            Long projectId,
            String q,
            Long departmentId,
            boolean includeChildDepartments,
            String city,
            String gender,
            String page,
            String size
    ) {
        PaginationParams pagination = PaginationParams.parse(page, size);

        String search = normalizeText(q, 100, "q");
        String cityFilter = normalizeText(city, 255, "city");
        if (gender != null && !"M".equals(gender) && !"F".equals(gender)) {
            throw invalidParameter("gender должен быть M или F");
        }

        requirePositiveId(projectId, "projectId");

        if (departmentId != null) {
            requirePositiveId(departmentId, "departmentId");
        }

        if (includeChildDepartments && departmentId == null) {
            throw invalidParameter(
                    "includeChildDepartments=true требует departmentId"
            );
        }

        requireProjectAccess(projectId);

        if (departmentId != null
                && !departmentRepository.existsAvailableByProject(
                projectId,
                departmentId
        )) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "DEPARTMENT_NOT_FOUND",
                    "Подразделение не найдено или недоступно"
            );
        }

        String emailPattern = RecipientDirectorySql.emailPattern();

        long totalElements = employeeRepository.countDirectoryEmployees(
                projectId,
                departmentId,
                includeChildDepartments,
                search,
                cityFilter,
                gender,
                emailPattern
        );

        long offset = (long) pagination.page() * pagination.size();

        var items = employeeRepository.findDirectoryEmployees(
                        projectId,
                        departmentId,
                        includeChildDepartments,
                        search,
                        cityFilter,
                        gender,
                        emailPattern,
                        pagination.size(),
                        offset
                )
                .stream()
                .map(row -> new EmployeeResponse(
                        row.getId(),
                        row.getFullName(),
                        row.getEmail(),
                        row.getDepartmentId(),
                        row.getCity()
                ))
                .toList();

        return new PageResponse<>(
                items,
                pagination.page(),
                pagination.size(),
                totalElements
        );
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public PageResponse<RecipientFilterOptionResponse> getFilterOptions(
            Long projectId,
            String q,
            String page,
            String size
    ) {
        PaginationParams pagination = PaginationParams.parse(page, size);
        String search = normalizeText(q, 100, "q");

        requirePositiveId(projectId, "projectId");
        requireProjectAccess(projectId);

        String emailPattern = RecipientDirectorySql.emailPattern();

        long totalElements = employeeRepository.countDirectoryCities(
                projectId,
                search,
                emailPattern
        );

        long offset = (long) pagination.page() * pagination.size();

        var items = employeeRepository.findDirectoryCities(
                        projectId,
                        search,
                        emailPattern,
                        pagination.size(),
                        offset
                )
                .stream()
                .map(row -> new RecipientFilterOptionResponse(
                        row.getValue(),
                        row.getLabel()
                ))
                .toList();

        return new PageResponse<>(
                items,
                pagination.page(),
                pagination.size(),
                totalElements
        );
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public PageResponse<GroupResponse> getGroups(
            Long projectId,
            String q,
            String page,
            String size
    ) {
        PaginationParams pagination = PaginationParams.parse(page, size);
        String search = normalizeText(q, 100, "q");

        requirePositiveId(projectId, "projectId");
        requireProjectAccess(projectId);

        long totalElements = mailingGroupRepository.countAvailableGroups(
                projectId,
                search
        );

        long offset = (long) pagination.page() * pagination.size();

        var items = mailingGroupRepository.findAvailableGroups(
                        projectId,
                        search,
                        pagination.size(),
                        offset
                )
                .stream()
                .map(group -> new GroupResponse(
                        group.getId(),
                        group.getName()
                ))
                .toList();

        return new PageResponse<>(
                items,
                pagination.page(),
                pagination.size(),
                totalElements
        );
    }

    private void requireProjectAccess(Long projectId) {
        if (!projectRepository.existsById(projectId)) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "PROJECT_NOT_FOUND",
                    "Проект не найден"
            );
        }

        projectAccessService.requireAccess(projectId);
    }
    private void requirePositiveId(Long value, String name) {
        if (value == null || value <= 0) {
            throw invalidParameter(
                    name + " должен быть положительным"
            );
        }
    }

    private String normalizeText(
            String value,
            int maxLength,
            String name
    ) {
        if (value == null) {
            return "";
        }

        if (value.length() > maxLength) {
            throw invalidParameter(
                    name + " не должен превышать "
                            + maxLength + " символов"
            );
        }

        if (value.codePoints().anyMatch(Character::isISOControl)) {
            throw invalidParameter(
                    name + " содержит недопустимые управляющие символы"
            );
        }

        return value.strip();
    }

    private ApiException invalidParameter(String message) {
        return new ApiException(
                HttpStatus.BAD_REQUEST,
                "INVALID_PARAMETER",
                message
        );
    }
}
