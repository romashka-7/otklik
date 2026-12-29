package ru.otklik.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "mailing_groups")
public class MailingGroup {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(name = "project_id", updatable = false)
    private Long projectId;

    public MailingGroup(Long projectId, String name) {
        this.projectId = projectId;
        this.name = name;
    }

    protected MailingGroup() {
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }
}