package ru.otklik.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import ru.otklik.backend.tracking.TrackingClient;

import java.io.IOException;
import java.util.UUID;

@Service
public class TestEmailDispatchService {

    private static final Logger log =
            LoggerFactory.getLogger(TestEmailDispatchService.class);

    private final TestEmailJobService jobs;
    private final SmtpEmailService smtp;
    private final TrackingClient tracking;

    public TestEmailDispatchService(
            TestEmailJobService jobs,
            SmtpEmailService smtp,
            TrackingClient tracking
    ) {
        this.jobs = jobs;
        this.smtp = smtp;
        this.tracking = tracking;
    }

    public void processNext() {
        jobs.markStaleUnknown();

        jobs.claim().ifPresent(job -> send(job, () -> {}));
    }

    public void processCampaignJob(UUID id, Runnable beforeSmtp) {
        jobs.claimCampaignJob(id).ifPresent(job -> send(job, beforeSmtp));
    }

    private void send(TestEmailJobService.Job job, Runnable beforeSmtp) {
        String outgoingHtml = job.htmlBody();

        if (job.openCode() != null) {
            try {
                outgoingHtml = tracking.prepareOpenPixel(outgoingHtml, job.openCode());
            } catch (InterruptedException e) {
                try {
                    jobs.failTrackingSetup(job.id());
                } finally {
                    Thread.currentThread().interrupt();
                }
                return;
            } catch (IOException | RuntimeException e) {
                log.warn("Tracking setup failed for job {}: {}",
                        job.id(), e.getClass().getSimpleName());
                jobs.failTrackingSetup(job.id());
                return;
            }
        }

        try {
            beforeSmtp.run();
        } catch (RuntimeException unavailable) {
            jobs.releaseCampaignJob(job.id());
            throw unavailable;
        }

        boolean success;
        try {
            if (job.blindRecipients().isEmpty()) {
                smtp.send(job.fromEmail(), job.fromName(), job.to(), job.subject(), outgoingHtml);
            } else {
                smtp.sendCommon(job.fromEmail(), job.fromName(), job.blindRecipients(), job.subject(), outgoingHtml);
            }
            success = true;
        } catch (Exception e) {
            log.warn("SMTP job {} failed: {}", job.id(), e.getClass().getSimpleName());
            success = false;
        }

        jobs.finish(job.id(), success);
    }
}