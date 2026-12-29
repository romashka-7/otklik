package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.CampaignResponse;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.AppUser;
import ru.otklik.backend.model.Employee;
import ru.otklik.backend.model.Sender;
import ru.otklik.backend.repository.EmployeeRepository;
import ru.otklik.backend.repository.SenderRepository;

import java.util.List;

@Service
public class TestEmailService {
    private final CampaignService campaignService;
    private final EmployeeRepository employeeRepository;
    private final CurrentUserService currentUserService;
    private final PersonalizationService personalizationService;
    private final SenderRepository senderRepository;

    public TestEmailService(CampaignService campaignService,
                            EmployeeRepository employeeRepository,
                            CurrentUserService currentUserService,
                            PersonalizationService personalizationService,
                            SenderRepository senderRepository) {
        this.campaignService = campaignService;
        this.employeeRepository = employeeRepository;
        this.currentUserService = currentUserService;
        this.personalizationService = personalizationService;
        this.senderRepository = senderRepository;
    }

    @Transactional
    public PreparedContent prepare(Long campaignId, Long previewEmployeeId) {
        CampaignResponse campaign = campaignService.getByIdForUpdate(campaignId);

        if (!"DRAFT".equals(campaign.status())) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_NOT_EDITABLE",
                    "Тестовая отправка доступна только для черновика"
            );
        }
        if (campaign.subject() == null || campaign.subject().isBlank()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "SUBJECT_REQUIRED",
                    "Заполните тему письма"
            );
        }
        if (campaign.subject().contains("\r") || campaign.subject().contains("\n")) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Тема письма не должна содержать переносы строк"
            );
        }
        if (campaign.senderId() == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "SENDER_REQUIRED",
                    "Выберите отправителя"
            );
        }
        Sender sender = senderRepository.findById(campaign.senderId())
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "SENDER_NOT_FOUND",
                        "Отправитель не найден"
                ));
        if (!campaign.projectId().equals(sender.getProject().getId())) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_SENDER",
                    "Отправитель принадлежит другому проекту"
            );
        }

        AppUser user = currentUserService.get();
        Long employeeId = previewEmployeeId == null ? user.getEmployeeId() : previewEmployeeId;

        if (!user.getEmployeeId().equals(employeeId)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "EMPLOYEE_ACCESS_DENIED",
                    "Для тестового письма доступны только данные вашего сотрудника"
            );
        }
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "EMPLOYEE_NOT_FOUND",
                        "Сотрудник не найден"
                ));
        if (employee.isDismissed() || employee.isMasked()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "EMPLOYEE_UNAVAILABLE",
                    "Данные сотрудника недоступны для подстановки"
            );
        }
        String htmlBody = campaign.htmlBody();
        String departmentName = null;
        if (personalizationService.usesDepartment(htmlBody)) {
            departmentName = employeeRepository.findPersonalizationDepartments(List.of(employeeId)).stream()
                    .findFirst()
                    .map(EmployeeRepository.PersonalizationDepartment::getDepartmentName)
                    .orElse(null);
        }
        String html = personalizationService.renderForEmployee(htmlBody, employee, departmentName);

        return new PreparedContent(sender.getEmail(), sender.getDisplayName(),
                "[ТЕСТ] " + campaign.subject(), html);
    }

    public record PreparedContent(String fromEmail, String fromName,
                                  String subject, String htmlBody) {}
}
