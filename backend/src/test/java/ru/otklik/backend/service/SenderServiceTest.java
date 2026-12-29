package ru.otklik.backend.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import ru.otklik.backend.dto.CreateSenderRequest;
import ru.otklik.backend.dto.SenderResponse;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.Sender;
import ru.otklik.backend.repository.ProjectRepository;
import ru.otklik.backend.repository.SenderRepository;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class SenderServiceTest {
    private static final long PROJECT_ID = 10L;
    private static final String EMAIL = "hr@example.test";
    private final SenderRepository senders = mock(SenderRepository.class);
    private final ProjectRepository projects = mock(ProjectRepository.class);
    private final ProjectAccessService access = mock(ProjectAccessService.class);
    private final SenderService service = new SenderService(senders, projects, access);

    @BeforeEach
    void projectExists() {
        when(projects.existsById(PROJECT_ID)).thenReturn(true);
    }

    @Test
    void createsSenderWithoutDisplayName() {
        var sender = mock(Sender.class);
        when(sender.getId()).thenReturn(17L);
        when(sender.getEmail()).thenReturn(EMAIL);
        when(senders.insertIfAbsent(PROJECT_ID, EMAIL, null)).thenReturn(1);
        when(senders.findByProject_IdAndEmail(PROJECT_ID, EMAIL)).thenReturn(Optional.of(sender));

        assertEquals(new SenderResponse(17L, EMAIL, null),
                service.create(PROJECT_ID, new CreateSenderRequest(EMAIL, null)));
    }

    @Test
    void reportsDuplicateWhenInsertConflicts() {
        when(senders.insertIfAbsent(PROJECT_ID, EMAIL, "Отдел кадров")).thenReturn(0);
        var error = assertThrows(ApiException.class,
                () -> service.create(PROJECT_ID, new CreateSenderRequest(EMAIL, "Отдел кадров")));
        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        assertEquals("SENDER_EMAIL_CONFLICT", error.getCode());
    }

    @Test
    void preventsAddingSenderToAnotherProject() {
        doThrow(new ApiException(HttpStatus.FORBIDDEN, "PROJECT_ACCESS_DENIED", "Нет доступа"))
                .when(access).requireAccess(PROJECT_ID);
        var error = assertThrows(ApiException.class,
                () -> service.create(PROJECT_ID, new CreateSenderRequest(EMAIL, null)));
        assertEquals(HttpStatus.FORBIDDEN, error.getStatus());
        verifyNoInteractions(senders);
    }

    @Test
    void rejectsInvalidAddressesAndLineBreaks() {
        var mailbox = assertThrows(ApiException.class, () ->
                service.create(PROJECT_ID, new CreateSenderRequest("Name <" + EMAIL + ">", null)));
        var displayName = assertThrows(ApiException.class, () ->
                service.create(PROJECT_ID, new CreateSenderRequest(EMAIL, "Отдел\nкадров")));
        assertEquals("VALIDATION_ERROR", mailbox.getCode());
        assertEquals("VALIDATION_ERROR", displayName.getCode());
        verifyNoInteractions(senders);
    }
}
