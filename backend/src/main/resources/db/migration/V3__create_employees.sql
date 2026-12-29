CREATE TABLE employees (
    id BIGSERIAL PRIMARY KEY,
    person_uid UUID NOT NULL UNIQUE,

    last_name VARCHAR(100) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    gender VARCHAR(1),
    email VARCHAR(255),
    city VARCHAR(100),
    timezone VARCHAR(64) NOT NULL DEFAULT 'Europe/Moscow',

    is_dismissed BOOLEAN NOT NULL DEFAULT false,
    dismissed_at TIMESTAMPTZ,
    is_masked BOOLEAN NOT NULL DEFAULT false,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_employees_gender
        CHECK (gender IN ('M', 'F'))
);

CREATE UNIQUE INDEX ux_employees_email
    ON employees(email)
    WHERE email IS NOT NULL;