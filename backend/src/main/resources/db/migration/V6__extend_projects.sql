ALTER TABLE projects
    ADD COLUMN is_restricted BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN is_archived BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN created_by BIGINT,
    ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE projects
    ADD CONSTRAINT fk_projects_created_by
        FOREIGN KEY (created_by) REFERENCES app_users(id);

CREATE TABLE project_members (
    project_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,

    PRIMARY KEY (project_id, user_id),

    CONSTRAINT fk_project_members_project
        FOREIGN KEY (project_id) REFERENCES projects(id),

    CONSTRAINT fk_project_members_user
        FOREIGN KEY (user_id) REFERENCES app_users(id)
);

CREATE TABLE project_restrictions (
    project_id BIGINT NOT NULL,
    department_id BIGINT NOT NULL,

    PRIMARY KEY (project_id, department_id),

    CONSTRAINT fk_project_restrictions_project
        FOREIGN KEY (project_id) REFERENCES projects(id),

    CONSTRAINT fk_project_restrictions_department
        FOREIGN KEY (department_id) REFERENCES departments(id)
);