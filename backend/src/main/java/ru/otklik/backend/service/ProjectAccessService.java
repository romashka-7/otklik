package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.AppUser;
import ru.otklik.backend.model.UserRole;
import ru.otklik.backend.repository.ProjectRepository;

@Service
public class ProjectAccessService {

    private final ProjectRepository projectRepository;
    private final CurrentUserService currentUserService;

    public ProjectAccessService(
            ProjectRepository projectRepository,
            CurrentUserService currentUserService
    ) {
        this.projectRepository = projectRepository;
        this.currentUserService = currentUserService;
    }

    public void requireAccess(Long projectId) {
        AppUser user = currentUserService.get();
        if (!projectRepository.existsById(projectId)) {
            throw projectNotFound();
        }
        checkMembership(projectId, user);
    }

    public void requireAccessForLaunch(Long projectId) {
        AppUser user = currentUserService.get();
        projectRepository.findByIdForUpdate(projectId).orElseThrow(this::projectNotFound);
        checkMembership(projectId, user);
    }

    private ApiException projectNotFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "PROJECT_NOT_FOUND", "Проект не найден");
    }

    private void checkMembership(Long projectId, AppUser user) {

        if (user.getRole() == UserRole.ADMIN) {
            return;
        }

        boolean isMember = projectRepository.existsByIdAndMembers_Id(
                projectId,
                user.getId()
        );

        if (!isMember) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "PROJECT_ACCESS_DENIED",
                    "Нет доступа к проекту"
            );
        }
    }
}