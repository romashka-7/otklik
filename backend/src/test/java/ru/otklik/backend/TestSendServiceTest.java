package ru.otklik.backend;

import org.junit.jupiter.api.Test;
import ru.otklik.backend.dto.TestSendRequest;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.AppUser;
import ru.otklik.backend.service.TestEmailJobService;
import ru.otklik.backend.service.CurrentUserService;
import ru.otklik.backend.service.TestEmailService;
import ru.otklik.backend.service.TestSendService;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TestSendServiceTest {
    private final TestEmailService preparation = mock(TestEmailService.class);
    private final CurrentUserService currentUser = mock(CurrentUserService.class);
    private final TestEmailJobService jobs = mock(TestEmailJobService.class);
    private final TestSendService service = new TestSendService(preparation, currentUser, jobs);

    @Test
    void returnsQueuedWithPersistedId() {
        var user = mock(AppUser.class);
        when(user.getId()).thenReturn(7L);
        when(currentUser.get()).thenReturn(user);
        var content = new TestEmailService.PreparedContent("hr@example.test", "HR",
                "[ТЕСТ] Тема", "<p>Роман</p>");
        when(preparation.prepare(3L, null)).thenReturn(content);
        UUID id = UUID.randomUUID();
        when(jobs.enqueue(7L, 3L, "manager@example.test", content)).thenReturn(id);
        var result = service.accept(3L, new TestSendRequest("manager@example.test", null));
        assertEquals(id, result.testMessageId());
        assertEquals("QUEUED", result.status());
        verify(jobs).enqueue(7L, 3L, "manager@example.test", content);
    }

    @Test
    void rejectsInvalidCampaignIdBeforeEnqueue() {
        var error = assertThrows(ApiException.class,
                () -> service.accept(0L, new TestSendRequest("a@example.test", null)));
        assertEquals("INVALID_PARAMETER", error.getCode());
        verifyNoInteractions(jobs, preparation);
    }

    @Test
    void rejectsMultipleRecipientsBeforeEnqueue() {
        assertThrows(ApiException.class, () -> service.accept(3L,
                new TestSendRequest("a@example.test,b@example.test", null)));
        verifyNoInteractions(jobs, preparation);
    }

    @Test
    void rejectsHeaderInjectionBeforeEnqueue() {
        assertThrows(ApiException.class, () -> service.accept(3L,
                new TestSendRequest("a@example.test\r\nBcc:b@example.test", null)));
        verifyNoInteractions(jobs, preparation);
    }

    @Test
    void doesNotEnqueueWhenPreparationFails() {
        when(preparation.prepare(3L, null)).thenThrow(new ApiException(
                org.springframework.http.HttpStatus.BAD_REQUEST,
                "UNKNOWN_VARIABLE", "Неизвестная переменная"));
        var error = assertThrows(ApiException.class, () -> service.accept(3L,
                new TestSendRequest("a@example.test", null)));
        assertEquals("UNKNOWN_VARIABLE", error.getCode());
        verifyNoInteractions(jobs);
    }
}
