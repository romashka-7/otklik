package ru.otklik.backend;

import org.junit.jupiter.api.Test;
import org.springframework.mail.MailSendException;
import ru.otklik.backend.service.TestEmailJobService;
import ru.otklik.backend.service.SmtpEmailService;
import ru.otklik.backend.service.TestEmailDispatchService;
import ru.otklik.backend.tracking.TrackingClient;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class TestEmailDispatchServiceTest {
    private final TestEmailJobService jobs = mock(TestEmailJobService.class);
    private final SmtpEmailService smtp = mock(SmtpEmailService.class);
    private final TrackingClient tracking = mock(TrackingClient.class);
    private final TestEmailDispatchService worker = new TestEmailDispatchService(jobs, smtp, tracking);

    private final TestEmailJobService.Job job = new TestEmailJobService.Job(UUID.randomUUID(), "a@example.test", "hr@example.test",
            "HR", "Тема", "<p>Текст</p>", null);
    @Test
    void recordsSuccessOnlyAfterSmtp() throws Exception {
        when(jobs.claim()).thenReturn(Optional.of(job));
        worker.processNext();
        var order = inOrder(jobs, smtp);
        order.verify(jobs).markStaleUnknown();
        order.verify(jobs).claim();
        order.verify(smtp).send(job.fromEmail(), job.fromName(), job.to(), job.subject(), job.htmlBody());
        order.verify(jobs).finish(job.id(), true);
    }

    @Test
    void recordsSmtpFailure() throws Exception {
        when(jobs.claim()).thenReturn(Optional.of(job));
        doThrow(new MailSendException("Unavailable")).when(smtp)
                .send(job.fromEmail(), job.fromName(), job.to(), job.subject(), job.htmlBody());
        worker.processNext();
        verify(jobs).finish(job.id(), false);
    }

    @Test
    void databaseFailureAfterSmtpDoesNotBecomeSmtpFailure() throws Exception {
        when(jobs.claim()).thenReturn(Optional.of(job));
        doThrow(new IllegalStateException("DB unavailable")).when(jobs).finish(job.id(), true);
        assertThrows(IllegalStateException.class, worker::processNext);
        verify(jobs, never()).finish(job.id(), false);
        verify(smtp, times(1)).send(job.fromEmail(), job.fromName(), job.to(), job.subject(), job.htmlBody());
    }

    @Test
    void releasesCampaignJobWhenRatePermitIsUnavailable() {
        when(jobs.claimCampaignJob(job.id())).thenReturn(Optional.of(job));

        var failure = new IllegalStateException("Rate permit unavailable");
        assertThrows(IllegalStateException.class,
                () -> worker.processCampaignJob(job.id(), () -> { throw failure; }));

        verify(jobs).releaseCampaignJob(job.id());
        verifyNoInteractions(smtp);
    }

    @Test
    void emptyQueueDoesNotSend() {
        when(jobs.claim()).thenReturn(Optional.empty());
        worker.processNext();
        verifyNoInteractions(smtp);
    }
}
