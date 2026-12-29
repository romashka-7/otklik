package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.DepartmentResponse;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.Department;
import ru.otklik.backend.repository.DepartmentRepository;
import ru.otklik.backend.repository.ProjectRepository;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class DepartmentService {
    private final DepartmentRepository departmentRepository;
    private final ProjectRepository projectRepository;
    private final ProjectAccessService projectAccessService;

    public DepartmentService(DepartmentRepository departmentRepository,
                             ProjectRepository projectRepository,
                             ProjectAccessService projectAccessService){
        this.departmentRepository = departmentRepository;
        this.projectRepository = projectRepository;
        this.projectAccessService = projectAccessService;
    }

    @Transactional(readOnly = true)
    public List<DepartmentResponse> getByProject(Long projectId) {
        if(projectId == null || projectId <= 0){
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_PARAMETER",
                    "projectId должен быть положительным"
            );
        }
        if(!projectRepository.existsById(projectId)) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "PROJECT_NOT_FOUND",
                    "Проект не найден"
            );
        }

        projectAccessService.requireAccess(projectId);

        List<Department> departments = departmentRepository.findAvailableByProject(projectId);

        Set<Long> availableIds = departments.stream()
                .map(Department::getId)
                .collect(Collectors.toSet());

        return departments.stream()
                .map(department -> {
                    Long parentId = department.getParentId();

                    if (parentId != null
                            && !availableIds.contains(parentId)) {
                        parentId = null;
                    }

                    return new DepartmentResponse(
                            department.getId(),
                            department.getName(),
                            parentId
                    );
                })
                .toList();
    }
}
