CREATE TABLE app_users (
    id BIGSERIAL PRIMARY KEY,
    login VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255),
    role VARCHAR(20) NOT NULL,
    employee_id BIGINT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_app_users_login
        UNIQUE (login),

    CONSTRAINT fk_app_users_employee
        FOREIGN KEY (employee_id) REFERENCES employees(id),

    CONSTRAINT chk_app_users_role
        CHECK (role IN ('ADMIN', 'MANAGER'))
);