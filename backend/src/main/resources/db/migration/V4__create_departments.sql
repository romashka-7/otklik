CREATE TABLE departments (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    kind VARCHAR(20) NOT NULL,
    parent_id BIGINT,
    head_employee_id BIGINT,
    mail_domain VARCHAR(100),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT fk_departments_parent
        FOREIGN KEY (parent_id) REFERENCES departments(id),

    CONSTRAINT fk_departments_head
        FOREIGN KEY (head_employee_id) REFERENCES employees(id),

    CONSTRAINT chk_departments_kind
        CHECK (kind IN ('LEGAL_ENTITY', 'DIVISION', 'DEPARTMENT'))
);

CREATE INDEX ix_departments_parent
    ON departments(parent_id);

CREATE TABLE employee_departments (
    employee_id BIGINT NOT NULL,
    department_id BIGINT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY (employee_id, department_id),

    CONSTRAINT fk_employee_departments_employee
        FOREIGN KEY (employee_id) REFERENCES employees(id),

    CONSTRAINT fk_employee_departments_department
        FOREIGN KEY (department_id) REFERENCES departments(id)
);