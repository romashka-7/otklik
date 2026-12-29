package ru.otklik.backend.service;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.RecipientAccepted;
import ru.otklik.backend.dto.RecipientRejected;
import ru.otklik.backend.dto.RecipientSelection;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.Department;
import ru.otklik.backend.repository.DepartmentRepository;
import ru.otklik.backend.repository.EmployeeRepository;
import ru.otklik.backend.repository.ProjectRepository;
import ru.otklik.backend.repository.RecipientCandidateRow;
import ru.otklik.backend.repository.sql.RecipientDirectorySql;
import tools.jackson.databind.ObjectMapper;
import ru.otklik.backend.repository.MailingGroupRepository;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class RecipientCalculationService {

    private static final Pattern EMPLOYEE_EMAIL_PATTERN = Pattern.compile(RecipientDirectorySql.emailPattern());
    private static final String EMPLOYEE_EMAIL_UNAVAILABLE_MESSAGE = "Адрес недоступен для этого проекта";

    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;
    private final ProjectRepository projectRepository;
    private final ProjectAccessService projectAccessService;
    private final ObjectMapper objectMapper;
    private final Validator validator;
    private final MailingGroupRepository mailingGroupRepository;

    public RecipientCalculationService(
            EmployeeRepository employeeRepository,
            DepartmentRepository departmentRepository,
            ProjectRepository projectRepository,
            ProjectAccessService projectAccessService,
            ObjectMapper objectMapper,
            Validator validator,
            MailingGroupRepository mailingGroupRepository
    ) {
        this.employeeRepository = employeeRepository;
        this.departmentRepository = departmentRepository;
        this.projectRepository = projectRepository;
        this.projectAccessService = projectAccessService;
        this.objectMapper = objectMapper;
        this.validator = validator;
        this.mailingGroupRepository = mailingGroupRepository;
    }

    @Transactional(
            readOnly = true,
            isolation = Isolation.REPEATABLE_READ
    )
    public RecipientCalculationResult calculate(
            Long projectId,
            RecipientSelection selection
    ) {
        requireProjectAccess(projectId);
        validateSelection(selection);
        requireMailGroupEmailsAllowed(projectId, selection);
        requireAvailableDepartments(projectId, selection);

        var accepted = new ArrayList<RecipientAccepted>();
        var rejected = new ArrayList<RecipientRejected>();
        Set<Long> employeeIds = new HashSet<>(selection.employeeIds());
        resolveEmployeeEmails(projectId, selection.employeeEmails()).forEach((email, employeeId) -> {
            if (employeeId == null) {
                rejected.add(new RecipientRejected(null, RecipientRejected.EMPLOYEE_EMAIL_UNAVAILABLE,
                        EMPLOYEE_EMAIL_UNAVAILABLE_MESSAGE, email));
            } else {
                employeeIds.add(employeeId);
            }
        });
        Set<Long> groupIds = new HashSet<>(selection.groupIds());

        if (!groupIds.isEmpty()) {
            String groupIdsJson = objectMapper.writeValueAsString(groupIds);

            long availableCount =
                    mailingGroupRepository.countSelectedAvailableGroups(
                            projectId,
                            groupIdsJson,
                            ""
                    );

            if (availableCount != groupIds.size()) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "INVALID_RECIPIENT_SELECTION",
                        "Выбрана отсутствующая или недоступная группа"
                );
            }

            employeeIds.addAll(
                    mailingGroupRepository.findSelectedGroupEmployeeIds(
                            projectId,
                            groupIdsJson,
                            ""
                    )
            );
        }

        String employeeIdsJson = objectMapper.writeValueAsString(employeeIds);

        String departmentIdsJson = objectMapper.writeValueAsString(
                selection.departmentIds()
        );

        String city = normalizeCity(selection.filters().city());

        var candidates = employeeRepository.findRecipientCandidates(
                projectId,
                employeeIdsJson,
                departmentIdsJson,
                selection.includeChildDepartments(),
                city,
                selection.filters().gender(),
                RecipientDirectorySql.emailPattern()
        );

        Set<String> acceptedEmails = new HashSet<>();

        for (RecipientCandidateRow candidate : candidates) {
            RejectionReason reason = findRejectionReason(candidate);

            if (reason != null) {
                rejected.add(toRejected(candidate, reason));
                continue;
            }

            String emailKey = normalizeEmail(candidate.getEmail());

            if (!acceptedEmails.add(emailKey)) {
                rejected.add(toRejected(
                        candidate,
                        RejectionReason.DUPLICATE_EMAIL
                ));
                continue;
            }

            accepted.add(new RecipientAccepted(
                    candidate.getEmployeeId(),
                    candidate.getFullName(),
                    candidate.getEmail()
            ));
        }

        for (String email : selection.mailGroupEmails()) {
            if (acceptedEmails.add(normalizeEmail(email))) {
                accepted.add(new RecipientAccepted(null, email, email));
            } else {
                rejected.add(new RecipientRejected(null, RejectionReason.DUPLICATE_EMAIL.name(),
                        "Этот email уже есть в списке получателей", email));
            }
        }

        return new RecipientCalculationResult(
                accepted,
                rejected
        );
    }

    private RejectionReason findRejectionReason(
            RecipientCandidateRow candidate
    ) {
        if (!Boolean.TRUE.equals(candidate.getAvailable())) {
            return RejectionReason.EMPLOYEE_NOT_AVAILABLE;
        }

        if (Boolean.TRUE.equals(candidate.getMasked())) {
            return RejectionReason.EMPLOYEE_MASKED;
        }

        if (Boolean.TRUE.equals(candidate.getDismissed())) {
            return RejectionReason.EMPLOYEE_DISMISSED;
        }

        if (!Boolean.TRUE.equals(candidate.getCityMatches()) || !Boolean.TRUE.equals(candidate.getGenderMatches())) {
            return RejectionReason.FILTER_MISMATCH;
        }

        if (!Boolean.TRUE.equals(candidate.getEmailValid())) {
            return RejectionReason.EMAIL_UNAVAILABLE;
        }

        return null;
    }

    private RecipientRejected toRejected(
            RecipientCandidateRow candidate,
            RejectionReason reason
    ) {
        return new RecipientRejected(
                candidate.getEmployeeId(),
                reason.name(),
                reason.message
        );
    }

    private void requireProjectAccess(Long projectId) {
        if (projectId == null || projectId <= 0) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_PARAMETER",
                    "projectId должен быть положительным"
            );
        }

        if (!projectRepository.existsById(projectId)) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "PROJECT_NOT_FOUND",
                    "Проект не найден"
            );
        }

        projectAccessService.requireAccess(projectId);
    }

    private void validateSelection(RecipientSelection selection) {
        if (selection == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Выбор получателей обязателен"
            );
        }

        var violations = validator.validate(selection);

        if (!violations.isEmpty()) {
            String message = violations.stream()
                    .map(ConstraintViolation::getMessage)
                    .distinct()
                    .sorted()
                    .collect(Collectors.joining("; "));

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "VALIDATION_ERROR",
                    message
            );
        }
    }

    void requireMailGroupEmailsAllowed(Long projectId, RecipientSelection selection) {
        if (selection.mailGroupEmails().isEmpty()) {
            return;
        }
        if (projectRepository.isRestricted(projectId)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "MAIL_GROUPS_NOT_ALLOWED",
                    "В проекте с ограниченной аудиторией нельзя вводить email почтовых групп"
            );
        }
        for (String email : selection.mailGroupEmails()) {
            TestSendService.requireMailbox(email, "INVALID_MAIL_GROUP_EMAIL");
        }
    }

    void requireEmployeeEmailsAvailable(Long projectId, RecipientSelection selection) {
        if (resolveEmployeeEmails(projectId, selection.employeeEmails()).containsValue(null)) {
            throw new ApiException(HttpStatus.FORBIDDEN, RecipientRejected.EMPLOYEE_EMAIL_UNAVAILABLE,
                    EMPLOYEE_EMAIL_UNAVAILABLE_MESSAGE);
        }
    }

    private Map<String, Long> resolveEmployeeEmails(Long projectId, List<String> emails) {
        Map<String, Long> recipients = new LinkedHashMap<>();
        for (String email : emails) {
            if (email == null || email.length() > 254 || email.indexOf('@') > 64
                    || !EMPLOYEE_EMAIL_PATTERN.matcher(email).matches()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMPLOYEE_EMAIL",
                        "Укажите корректный email сотрудника");
            }
            recipients.put(email.toLowerCase(Locale.ROOT), null);
        }
        if (!recipients.isEmpty()) {
            String emailsJson = objectMapper.writeValueAsString(recipients.keySet());
            for (var match : employeeRepository.findAvailableEmployeeEmails(projectId, emailsJson)) {
                recipients.put(match.getEmail(), match.getEmployeeId());
            }
        }
        return recipients;
    }

    private void requireAvailableDepartments(
            Long projectId,
            RecipientSelection selection
    ) {
        if (selection.departmentIds().isEmpty()) {
            return;
        }

        Set<Long> availableIds = departmentRepository
                .findAvailableByProject(projectId)
                .stream()
                .map(Department::getId)
                .collect(Collectors.toSet());

        boolean allAvailable = selection.departmentIds()
                .stream()
                .allMatch(availableIds::contains);

        if (!allAvailable) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_RECIPIENT_SELECTION",
                    "Выбрано отсутствующее или недоступное подразделение"
            );
        }
    }

    private String normalizeCity(String city) {
        if (city == null) {
            return "";
        }

        if (city.codePoints().anyMatch(Character::isISOControl)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_PARAMETER",
                    "city содержит недопустимые управляющие символы"
            );
        }

        return city.strip();
    }

    private String normalizeEmail(String email) {
        int separator = email.lastIndexOf('@');

        String localPart = email.substring(0, separator);
        String domain = email.substring(separator + 1)
                .toLowerCase(Locale.ROOT);

        return localPart + "@" + domain;
    }

    private enum RejectionReason {

        EMPLOYEE_NOT_AVAILABLE(
                "Сотрудник не найден или недоступен"
        ),

        EMPLOYEE_MASKED(
                "Данные сотрудника обезличены"
        ),

        EMPLOYEE_DISMISSED(
                "Сотрудник уволен"
        ),

        FILTER_MISMATCH(
                "Сотрудник не соответствует фильтрам аудитории"
        ),

        EMAIL_UNAVAILABLE(
                "У сотрудника отсутствует подходящий email"
        ),

        DUPLICATE_EMAIL(
                "Email уже выбран у другого сотрудника"
        );

        private final String message;

        RejectionReason(String message) {
            this.message = message;
        }
    }
}
