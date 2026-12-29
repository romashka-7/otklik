CREATE TABLE templates (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL,
    name VARCHAR(255) NOT NULL,
    html_body TEXT NOT NULL,
    editor_state JSONB,
    is_public BOOLEAN NOT NULL DEFAULT false,
    created_by BIGINT NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT fk_templates_project
        FOREIGN KEY (project_id) REFERENCES projects(id),

    CONSTRAINT fk_templates_created_by
        FOREIGN KEY (created_by) REFERENCES app_users(id)
);