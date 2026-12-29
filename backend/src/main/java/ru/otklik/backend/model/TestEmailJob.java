package ru.otklik.backend.model;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "test_email_jobs")
public class TestEmailJob {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "campaign_id", nullable = false)
    private Long campaignId;

    @Column(length = 255)
    private String recipient;

    @Column(name = "recipient_employee_id", updatable = false)
    private Long recipientEmployeeId;

    @Column(name = "send_not_before", updatable = false)
    private Instant sendNotBefore;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "blind_recipients", columnDefinition = "jsonb", updatable = false)
    private List<String> blindRecipients;

    @Column(name = "from_email", nullable = false, length = 255)
    private String fromEmail;

    @Column(name = "from_name", length = 255)
    private String fromName;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String subject;

    @Column(name = "html_body", nullable = false, columnDefinition = "TEXT")
    private String htmlBody;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(name = "accepted_at", nullable = false, insertable = false, updatable = false)
    private Instant acceptedAt;
    @Column(name = "started_at")
    private Instant startedAt;
    @Column(name = "finished_at")
    private Instant finishedAt;
    @Column(name = "error_code", length = 100)
    private String errorCode;

    @Column(name = "open_code", length = 128, updatable = false)
    private String openCode;

    @Column(name = "dispatch_id", updatable = false)
    private UUID dispatchId;

    public String getOpenCode() {
        return openCode;
    }

    protected TestEmailJob() {}

    public TestEmailJob(Long userId, Long campaignId, String recipient,
                        String fromEmail, String fromName, String subject, String htmlBody,
                        String openCode) {
        this.userId = userId;
        this.campaignId = campaignId;
        this.recipient = recipient;
        this.fromEmail = fromEmail;
        this.fromName = fromName;
        this.subject = subject;
        this.htmlBody = htmlBody;
        this.status = "QUEUED";
        this.openCode = openCode;
    }

    public static TestEmailJob forDispatch(UUID dispatchId, Long userId, Long campaignId,
                                           String recipient, Long recipientEmployeeId, String fromEmail,
                                           String fromName, String subject, String htmlBody, String openCode,
                                           Instant sendNotBefore) {
        var job = new TestEmailJob(userId, campaignId, recipient, fromEmail, fromName, subject, htmlBody, openCode);
        job.dispatchId = dispatchId;
        job.recipientEmployeeId = recipientEmployeeId;
        job.sendNotBefore = sendNotBefore;
        if (sendNotBefore != null) {
            job.status = "SCHEDULED";
        }
        return job;
    }

    public static TestEmailJob forCommonDispatch(UUID dispatchId, Long userId, Long campaignId,
                                                List<String> recipients, String fromEmail, String fromName,
                                                String subject, String htmlBody, String openCode, Instant sendNotBefore) {
        var job = forDispatch(dispatchId, userId, campaignId, null, null, fromEmail, fromName,
                subject, htmlBody, openCode, sendNotBefore);
        job.blindRecipients = List.copyOf(recipients);
        return job;
    }

    public List<String> getBlindRecipients() {
        return blindRecipients;
    }

    public UUID getId() {
        return id;
    }

    public String getRecipient() {
        return recipient;
    }

    public String getFromEmail() {
        return fromEmail;
    }

    public String getFromName() {
        return fromName;
    }

    public String getSubject() {
        return subject;
    }

    public String getHtmlBody() {
        return htmlBody;
    }
}
