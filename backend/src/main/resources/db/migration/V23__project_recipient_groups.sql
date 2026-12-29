ALTER TABLE mailing_groups
    ADD COLUMN project_id bigint REFERENCES projects(id),
    ADD COLUMN deleted_at timestamptz;

CREATE INDEX ix_mailing_groups_project ON mailing_groups(project_id);
