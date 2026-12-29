package ru.otklik.backend.model;

import jakarta.persistence.*;

import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Entity
@Table(name = "employees")
public class Employee {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "first_name", nullable = false, length = 100)
    private String firstName;

    @Column(name = "last_name", nullable = false, length = 100)
    private String lastName;

    @Column(name = "middle_name", length = 100)
    private String middleName;

    @Column(length = 100)
    private String city;

    @Column(nullable = false, length = 64)
    private String timezone;

    @Column(name = "is_dismissed", nullable = false)
    private boolean dismissed;

    @Column(name = "is_masked", nullable = false)
    private boolean masked;

    protected Employee() {
        // Для JPA
    }

    public Long getId() {
        return id;
    }

    public String getFirstName() {
        return firstName;
    }

    public String getFullName() {
        return Stream.of(lastName, firstName, middleName)
                .filter(Objects::nonNull)
                .filter(part -> !part.isBlank())
                .map(String::strip)
                .collect(Collectors.joining(" "));
    }

    public String getCity() {
        return city;
    }

    public String getTimezone() {
        return timezone;
    }

    public boolean isDismissed() {
        return dismissed;
    }

    public boolean isMasked() {
        return masked;
    }
}
