package ru.otklik.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import ru.otklik.backend.dto.RecipientAccepted;
import ru.otklik.backend.dto.RecipientRejected;

import java.util.UUID;

@Entity
@Table(name = "recipient_preview_items")
public class RecipientPreviewItem {

    @Id
    @GeneratedValue(
            strategy = GenerationType.SEQUENCE,
            generator = "recipient_preview_item_generator"
    )
    @SequenceGenerator(
            name = "recipient_preview_item_generator",
            sequenceName = "recipient_preview_item_seq",
            allocationSize = 50
    )
    private Long id;

    @Column(name = "preview_id", nullable = false)
    private UUID previewId;

    @Column(name = "employee_id")
    private Long employeeId;

    @Column(nullable = false, length = 10)
    private String kind;

    @Column(name = "full_name", columnDefinition = "text")
    private String fullName;

    @Column(length = 255)
    private String email;

    @Column(name = "rejection_code", length = 64)
    private String rejectionCode;

    @Column(name = "rejection_message", columnDefinition = "text")
    private String rejectionMessage;

    protected RecipientPreviewItem() {
    }

    public static RecipientPreviewItem accepted(
            UUID previewId,
            RecipientAccepted recipient
    ) {
        RecipientPreviewItem item = new RecipientPreviewItem();

        item.previewId = previewId;
        item.employeeId = recipient.employeeId();
        item.kind = "accepted";
        item.fullName = recipient.fullName();
        item.email = recipient.email();

        return item;
    }

    public static RecipientPreviewItem rejected(
            UUID previewId,
            RecipientRejected recipient
    ) {
        RecipientPreviewItem item = new RecipientPreviewItem();

        item.previewId = previewId;
        item.employeeId = recipient.employeeId();
        item.kind = "rejected";
        item.email = recipient.email();
        item.rejectionCode = recipient.code();
        item.rejectionMessage = recipient.message();

        return item;
    }

    public Long getEmployeeId() {
        return employeeId;
    }

    public String getFullName() {
        return fullName;
    }

    public String getEmail() {
        return email;
    }

    public String getRejectionCode() {
        return rejectionCode;
    }

    public String getRejectionMessage() {
        return rejectionMessage;
    }
}