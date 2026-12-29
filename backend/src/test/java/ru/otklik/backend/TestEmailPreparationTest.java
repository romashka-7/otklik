package ru.otklik.backend;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import ru.otklik.backend.dto.CampaignResponse;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.*;
import ru.otklik.backend.repository.EmployeeRepository;
import ru.otklik.backend.repository.SenderRepository;
import ru.otklik.backend.service.*;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TestEmailPreparationTest {
    private final CampaignService campaigns = mock(CampaignService.class);
    private final EmployeeRepository employees = mock(EmployeeRepository.class);
    private final CurrentUserService currentUser = mock(CurrentUserService.class);
    private final SenderRepository senders = mock(SenderRepository.class);
    private final TestEmailService service = new TestEmailService(campaigns, employees,
            currentUser, new PersonalizationService(), senders);
    private final CampaignResponse campaign = mock(CampaignResponse.class);

    @BeforeEach
    void setup() {
        when(campaigns.getByIdForUpdate(3L)).thenReturn(campaign);
        when(campaign.status()).thenReturn("DRAFT");
        when(campaign.subject()).thenReturn("Приглашение");
        when(campaign.htmlBody()).thenReturn("<p>{{имя}}</p>");
        when(campaign.projectId()).thenReturn(1L);
        when(campaign.senderId()).thenReturn(4L);
        var sender = mock(Sender.class);
        var project = mock(Project.class);
        when(project.getId()).thenReturn(1L);
        when(sender.getProject()).thenReturn(project);
        when(sender.getEmail()).thenReturn("hr@example.test");
        when(senders.findById(4L)).thenReturn(Optional.of(sender));
        var user = mock(AppUser.class);
        when(user.getEmployeeId()).thenReturn(12L);
        when(currentUser.get()).thenReturn(user);
    }

    @Test
    void rejectsOtherEmployeeBeforeReadingTheirData() {
        var error = assertThrows(ApiException.class, () -> service.prepare(3L, 99L));
        assertEquals("EMPLOYEE_ACCESS_DENIED", error.getCode());
        verifyNoInteractions(employees);
    }

    @Test
    void defaultsToOwnEmployeeAndSnapshotsSender() {
        var employee = mock(Employee.class);
        when(employee.getFirstName()).thenReturn("Иван & Пётр");
        when(employees.findById(12L)).thenReturn(Optional.of(employee));
        var result = service.prepare(3L, null);
        assertEquals("hr@example.test", result.fromEmail());
        assertEquals("[ТЕСТ] Приглашение", result.subject());
        assertEquals("<p>Иван &amp; Пётр</p>", result.htmlBody());
    }

    @Test
    void substitutesEmployeeFullNameAndDepartment() {
        when(campaign.htmlBody()).thenReturn("<p>{{фио}} — {{ подразделение }}</p>");
        var employee = mock(Employee.class);
        when(employee.getFullName()).thenReturn("Иванов Иван Петрович");
        when(employees.findById(12L)).thenReturn(Optional.of(employee));
        var department = mock(EmployeeRepository.PersonalizationDepartment.class);
        when(department.getDepartmentName()).thenReturn("Разработка & QA");
        when(employees.findPersonalizationDepartments(List.of(12L))).thenReturn(List.of(department));

        var result = service.prepare(3L, null);
        assertEquals("<p>Иванов Иван Петрович — Разработка &amp; QA</p>", result.htmlBody());
    }

    @Test
    void rejectsMissingDepartmentWhenUsed() {
        when(campaign.htmlBody()).thenReturn("<p>{{подразделение}}</p>");
        when(employees.findById(12L)).thenReturn(Optional.of(mock(Employee.class)));

        var error = assertThrows(ApiException.class, () -> service.prepare(3L, null));
        assertEquals("MISSING_VARIABLE_VALUE", error.getCode());
    }

    @Test
    void requiresSenderBeforeEnqueue() {
        when(campaign.senderId()).thenReturn(null);
        var error = assertThrows(ApiException.class, () -> service.prepare(3L, null));
        assertEquals("SENDER_REQUIRED", error.getCode());
    }

    @Test
    void subjectNewlineUsesContractValidationCode() {
        when(campaign.subject()).thenReturn("Тема\r\nBcc: hidden@example.test");
        var error = assertThrows(ApiException.class, () -> service.prepare(3L, null));
        assertEquals("VALIDATION_ERROR", error.getCode());
    }

    @Test
    void rejectsUnavailableOwnEmployee() {
        var employee = mock(Employee.class);
        when(employee.isMasked()).thenReturn(true);
        when(employees.findById(12L)).thenReturn(Optional.of(employee));
        var error = assertThrows(ApiException.class, () -> service.prepare(3L, null));
        assertEquals("EMPLOYEE_UNAVAILABLE", error.getCode());
    }
}
