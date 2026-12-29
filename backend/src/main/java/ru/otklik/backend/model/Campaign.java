package ru.otklik.backend.model;


import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.SQLRestriction;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "campaigns")
@SQLRestriction("deleted_at IS NULL")
public class Campaign {

    protected Campaign() {
        // Для JPA
    }

    public Campaign(
            Project project,
            String name,
            String subject,
            String htmlBody,
            String editorState,
            Sendmode sendmode
    ) {
        this.project = project;
        this.name = name;
        this.subject = subject;
        this.htmlBody = htmlBody;
        this.editorState = editorState;
        this.sendmode = sendmode;

        this.status = "DRAFT";

        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    public static Campaign reminderOf(Campaign parent, UUID key, String name, String subject, String htmlBody,
                                      ReminderAudience audience) {
        var reminder = new Campaign(parent.project, name, subject, htmlBody, null, parent.sendmode);
        reminder.parentCampaignId = parent.getId();
        reminder.reminderKey = key;
        reminder.reminderAudience = audience;
        reminder.assignSender(parent.sender);
        reminder.replaceRecipientFilter(parent.recipientFilterJson);
        return reminder;
    }

    public void updateContent(
            String name,
            String subject,
            String htmlBody,
            String editorState,
            Sendmode sendmode
    ) {
        this.name = name;
        this.subject = subject;
        this.htmlBody = htmlBody;
        this.editorState = editorState;
        this.sendmode = sendmode;
        this.updatedAt = Instant.now();
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(length = 255)
    private String subject;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @Column(name = "html_body", columnDefinition = "TEXT")
    private String htmlBody;

    @Column(name = "editor_state", columnDefinition = "TEXT")
    private String editorState;

    @Enumerated(EnumType.STRING)
    @Column(name = "send_mode", nullable = false)
    private Sendmode sendmode;

    @Column
    private String status;

    @Column(name = "parent_campaign_id", updatable = false)
    private Long parentCampaignId;

    @Column(name = "reminder_key", updatable = false)
    private UUID reminderKey;

    @Enumerated(EnumType.STRING)
    @Column(name = "reminder_audience", nullable = false, length = 16, updatable = false)
    private ReminderAudience reminderAudience = ReminderAudience.ALL;

    public ReminderAudience getReminderAudience() {
        return reminderAudience;
    }

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Column(name = "cancellation_requested_at")
    private Instant cancellationRequestedAt;

    @Column
    private Instant createdAt;

    @Column
    private Instant updatedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sender_id")
    private Sender sender;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "recipient_filter", columnDefinition = "jsonb")
    private String recipientFilterJson;

    public String getRecipientFilterJson() {
        return recipientFilterJson;
    }

    public void replaceRecipientFilter(String recipientFilterJson) {
        this.recipientFilterJson = recipientFilterJson;
        this.updatedAt = Instant.now();
    }

    public void assignSender(Sender sender) {
        this.sender = sender;
    }

    public Long getSenderId() {
        return sender == null ? null : sender.getId();
    }

    public Long getParentCampaignId() {
        return parentCampaignId;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getSubject() {
        return subject;
    }

    public Project getProject() {
        return project;
    }

    public String getHtmlBody() {
        return htmlBody;
    }

    public String getEditorState() {
        return editorState;
    }

    public Sendmode getSendmode() {
        return sendmode;
    }

    public void acceptDispatch(boolean scheduled) {
        this.status = scheduled ? "SCHEDULED" : "QUEUED";
        this.updatedAt = Instant.now();
    }

    public void markDeleted() {
        this.deletedAt = Instant.now();
        this.updatedAt = deletedAt;
    }

    public boolean isCancellationRequested() {
        return cancellationRequestedAt != null;
    }

    public void requestCancellation() {
        this.status = "CANCELLING";
        this.cancellationRequestedAt = Instant.now();
        this.updatedAt = cancellationRequestedAt;
    }

    public String getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
