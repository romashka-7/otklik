package ru.otklik.backend;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.AppUser;
import ru.otklik.backend.model.TestEmailJob;
import ru.otklik.backend.repository.AppUserRepository;
import ru.otklik.backend.repository.TestEmailJobRepository;
import ru.otklik.backend.service.TestEmailJobService;
import ru.otklik.backend.service.TestEmailService.PreparedContent;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TestEmailJobServiceTest {
    private final TestEmailJobRepository repository = mock(TestEmailJobRepository.class);
    private final AppUserRepository users = mock(AppUserRepository.class);
    private final TestEmailJobService service = new TestEmailJobService(repository, users);
    private final PreparedContent content = new PreparedContent(
            "hr@example.test", "HR", "[ТЕСТ] Тема", "<p>Иван</p>");

    @Test
    void locksUserBeforeCountingAndPersistsSnapshot() {
        when(users.findActiveForTestEmailUpdate(7L)).thenReturn(Optional.of(mock(AppUser.class)));
        when(repository.countRecentlyAccepted(7L)).thenReturn(9L);
        var saved = mock(TestEmailJob.class);
        UUID id = UUID.randomUUID();
        when(saved.getId()).thenReturn(id);
        when(repository.saveAndFlush(any(TestEmailJob.class))).thenReturn(saved);
        assertEquals(id, service.enqueue(7L, 3L, "a@example.test", content));
        var order = inOrder(users, repository);
        order.verify(users).findActiveForTestEmailUpdate(7L);
        order.verify(repository).countRecentlyAccepted(7L);
        var captured = ArgumentCaptor.forClass(TestEmailJob.class);
        order.verify(repository).saveAndFlush(captured.capture());
        assertEquals("a@example.test", captured.getValue().getRecipient());
        assertEquals(content.fromEmail(), captured.getValue().getFromEmail());
        assertEquals(content.subject(), captured.getValue().getSubject());
        assertEquals(content.htmlBody(), captured.getValue().getHtmlBody());
    }

    @Test
    void doesNotSaveEleventhJob() {
        when(users.findActiveForTestEmailUpdate(7L)).thenReturn(Optional.of(mock(AppUser.class)));
        when(repository.countRecentlyAccepted(7L)).thenReturn(10L);
        var error = assertThrows(ApiException.class,
                () -> service.enqueue(7L, 3L, "a@example.test", content));
        assertEquals("TOO_MANY_REQUESTS", error.getCode());
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void unavailableUserCannotEnqueue() {
        when(users.findActiveForTestEmailUpdate(7L)).thenReturn(Optional.empty());
        var error = assertThrows(ApiException.class,
                () -> service.enqueue(7L, 3L, "a@example.test", content));
        assertEquals("UNAUTHORIZED", error.getCode());
        verifyNoInteractions(repository);
    }

    @Test
    void failedClaimCannotReachSmtp() {
        var entity = mock(TestEmailJob.class);
        UUID id = UUID.randomUUID();
        when(entity.getId()).thenReturn(id);
        when(repository.findNextQueuedForUpdate()).thenReturn(Optional.of(entity));
        when(repository.markSending(id)).thenReturn(0);
        assertThrows(IllegalStateException.class, service::claim);
    }

    @Test
    void missingResultUpdateIsReported() {
        UUID id = UUID.randomUUID();
        when(repository.finish(id, "SENT", null)).thenReturn(0);
        assertThrows(IllegalStateException.class, () -> service.finish(id, true));
    }
}
