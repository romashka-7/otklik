package ru.otklik.tracking.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "tracking_open_codes")
public class TrackingOpenCode {

    @Id
    @Column(name = "code", length = 128)
    private String code;

    protected TrackingOpenCode() {}
}