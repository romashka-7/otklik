package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.CreateSenderRequest;
import ru.otklik.backend.dto.SenderResponse;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.Sender;
import ru.otklik.backend.repository.ProjectRepository;
import ru.otklik.backend.repository.SenderRepository;

import java.util.List;

@Service
public class SenderService {
    private final SenderRepository senderRepository;
    private final ProjectRepository projectRepository;
    private final ProjectAccessService projectAccessService;

    public SenderService(SenderRepository senderRepository,
                         ProjectRepository projectRepository,
                         ProjectAccessService projectAccessService) {
        this.senderRepository = senderRepository;
        this.projectRepository = projectRepository;
        this.projectAccessService = projectAccessService;
    }

    @Transactional(readOnly = true)
    public List<SenderResponse> getByProject(Long projectId) {
        requireProjectAccess(projectId);
        return senderRepository.findByProject_IdOrderByIdAsc(projectId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public SenderResponse create(Long projectId, CreateSenderRequest request) {
        if (projectId == null || projectId <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER",
                    "projectId должен быть положительным");
        }
        requireProjectAccess(projectId);

        String email = request.email();
        TestSendService.requireMailbox(email, "VALIDATION_ERROR");
        String displayName = request.displayName();
        if (displayName != null && (displayName.contains("\r") || displayName.contains("\n"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                    "Имя отправителя содержит перенос строки");
        }
        if (senderRepository.insertIfAbsent(projectId, email, displayName) == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "SENDER_EMAIL_CONFLICT",
                    "Этот email уже добавлен в проект");
        }
        return senderRepository.findByProject_IdAndEmail(projectId, email)
                .map(this::toResponse)
                .orElseThrow();
    }

    private void requireProjectAccess(Long projectId) {
        if (!projectRepository.existsById(projectId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "PROJECT_NOT_FOUND", "Проект не найден");
        }
        projectAccessService.requireAccess(projectId);
    }

    private SenderResponse toResponse(Sender sender) {
        return new SenderResponse(sender.getId(), sender.getEmail(), sender.getDisplayName());
    }
}
