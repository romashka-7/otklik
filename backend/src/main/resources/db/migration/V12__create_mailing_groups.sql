CREATE TABLE mailing_groups (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE mailing_group_members (
    id BIGSERIAL PRIMARY KEY,

    group_id BIGINT NOT NULL
        REFERENCES mailing_groups(id),

    employee_id BIGINT
        REFERENCES employees(id),

    child_group_id BIGINT
        REFERENCES mailing_groups(id),

    CONSTRAINT chk_group_member_one_target
        CHECK (
            (employee_id IS NOT NULL)
                <> (child_group_id IS NOT NULL)
            ),

    UNIQUE (group_id, employee_id),
    UNIQUE (group_id, child_group_id)
);

CREATE INDEX ix_group_members_employee
    ON mailing_group_members(employee_id);

CREATE INDEX ix_group_members_child
    ON mailing_group_members(child_group_id);