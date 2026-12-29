CREATE TABLE recipient_access_revision (
    id SMALLINT PRIMARY KEY CHECK (id = 1),
    revision BIGINT NOT NULL
);

INSERT INTO recipient_access_revision (id, revision)
VALUES (1, 0);


CREATE FUNCTION bump_recipient_access_revision()
    RETURNS TRIGGER
    LANGUAGE plpgsql
AS $$
BEGIN
UPDATE recipient_access_revision
SET revision = revision + 1
WHERE id = 1;

RETURN NULL;
END;
$$;


CREATE TRIGGER recipient_revision_employees
    AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON employees
    FOR EACH STATEMENT
    EXECUTE FUNCTION bump_recipient_access_revision();

CREATE TRIGGER recipient_revision_departments
    AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON departments
    FOR EACH STATEMENT
    EXECUTE FUNCTION bump_recipient_access_revision();

CREATE TRIGGER recipient_revision_employee_departments
    AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON employee_departments
    FOR EACH STATEMENT
    EXECUTE FUNCTION bump_recipient_access_revision();

CREATE TRIGGER recipient_revision_projects
    AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON projects
    FOR EACH STATEMENT
    EXECUTE FUNCTION bump_recipient_access_revision();

CREATE TRIGGER recipient_revision_project_restrictions
    AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON project_restrictions
    FOR EACH STATEMENT
    EXECUTE FUNCTION bump_recipient_access_revision();

CREATE TRIGGER recipient_revision_project_members
    AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON project_members
    FOR EACH STATEMENT
    EXECUTE FUNCTION bump_recipient_access_revision();

CREATE TRIGGER recipient_revision_app_users
    AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON app_users
    FOR EACH STATEMENT
    EXECUTE FUNCTION bump_recipient_access_revision();


CREATE TABLE recipient_previews (
    id UUID PRIMARY KEY,

    campaign_id BIGINT NOT NULL
        REFERENCES campaigns(id) ON DELETE CASCADE,

    project_id BIGINT NOT NULL
        REFERENCES projects(id) ON DELETE CASCADE,

    owner_id BIGINT NOT NULL
        REFERENCES app_users(id) ON DELETE CASCADE,

    calculated_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,

    access_revision BIGINT NOT NULL,

    accepted_count BIGINT NOT NULL CHECK (accepted_count >= 0),
    rejected_count BIGINT NOT NULL CHECK (rejected_count >= 0),

    CHECK (expires_at > calculated_at)
);

CREATE INDEX ix_recipient_previews_expiration
    ON recipient_previews(expires_at);


CREATE SEQUENCE recipient_preview_item_seq
    START WITH 1
    INCREMENT BY 50;

CREATE TABLE recipient_preview_items (
    id BIGINT PRIMARY KEY,

    preview_id UUID NOT NULL
        REFERENCES recipient_previews(id) ON DELETE CASCADE,

    employee_id BIGINT NOT NULL,
    kind VARCHAR(10) NOT NULL,

    full_name TEXT,
    email VARCHAR(255),

    rejection_code VARCHAR(64),
    rejection_message TEXT,

    CONSTRAINT uq_recipient_preview_employee
        UNIQUE (preview_id, employee_id),

    CONSTRAINT chk_recipient_preview_item_kind
        CHECK (kind IN ('accepted', 'rejected')),

    CONSTRAINT chk_recipient_preview_item_content
        CHECK (
            (
                kind = 'accepted'
                    AND full_name IS NOT NULL
                    AND email IS NOT NULL
                    AND rejection_code IS NULL
                    AND rejection_message IS NULL
                )
                OR
            (
                kind = 'rejected'
                    AND full_name IS NULL
                    AND email IS NULL
                    AND rejection_code IS NOT NULL
                    AND rejection_message IS NOT NULL
                )
            )
);

CREATE INDEX ix_recipient_preview_items_page
    ON recipient_preview_items(preview_id, kind, employee_id);