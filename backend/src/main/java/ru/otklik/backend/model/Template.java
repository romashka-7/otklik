package ru.otklik.backend.model;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.SQLRestriction;
import org.hibernate.type.SqlTypes;
import java.time.Instant;

@Entity
@Table(name = "templates")
@SQLRestriction("deleted_at IS NULL")
public class Template {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "project_id", nullable = false)
    private Long projectId;
    private String name;
    @Column(name = "html_body", columnDefinition = "text")
    private String htmlBody;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "editor_state", columnDefinition = "jsonb")
    private String editorJson;
    @Column(name = "is_public")
    private boolean published;
    @Column(name = "created_by")
    private Long createdBy;
    @Column(name = "created_at")
    private Instant createdAt;
    @Column(name = "updated_at")
    private Instant updatedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    protected Template() {}
    public Template(Long projectId, Long author, String name, String html, String json, boolean published) {
        this.projectId = projectId;
        this.createdBy = author;
        this.published = published;
        replaceContent(name, html, json);
        this.createdAt = this.updatedAt;
    }
    public void replaceContent(String name, String html, String json) {
        this.name = name;
        this.htmlBody = html;
        this.editorJson = json;
        this.updatedAt = Instant.now();
    }
    public void setPublished(boolean value) {
        this.published = value;
        this.updatedAt = Instant.now();
    }
    public void markDeleted() {
        this.deletedAt = Instant.now();
        this.updatedAt = deletedAt;
    }

    public Long getId() {
        return id;
    }

    public Long getProjectId() {
        return projectId;
    }

    public String getName() {
        return name;
    }

    public String getHtmlBody() {
        return htmlBody;
    }

    public String getEditorJson() {
        return editorJson;
    }

    public boolean isPublished() {
        return published;
    }

    public Long getCreatedBy() {
        return createdBy;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
