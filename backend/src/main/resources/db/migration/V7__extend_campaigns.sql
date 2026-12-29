CREATE TABLE senders (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL,
    email VARCHAR(255) NOT NULL,
    display_name VARCHAR(255),

    CONSTRAINT fk_senders_project
        FOREIGN KEY (project_id) REFERENCES projects(id),

    CONSTRAINT uq_senders_project_email
        UNIQUE (project_id, email)
);

ALTER TABLE campaigns
    ADD COLUMN sender_id BIGINT,
    ADD COLUMN schedule_type VARCHAR(20) NOT NULL DEFAULT 'IMMEDIATE',
    ADD COLUMN scheduled_at TIMESTAMPTZ,
    ADD COLUMN recurrence_cron VARCHAR(100),
    ADD COLUMN delivery_time_mode VARCHAR(20) NOT NULL DEFAULT 'NONE',
    ADD COLUMN local_send_time TIME,
    ADD COLUMN recipient_filter JSONB,
    ADD COLUMN created_by BIGINT,
    ADD COLUMN cancelled_by BIGINT,
    ADD COLUMN cancelled_at TIMESTAMPTZ;

ALTER TABLE campaigns
    ADD CONSTRAINT fk_campaigns_sender
        FOREIGN KEY (sender_id) REFERENCES senders(id),

    ADD CONSTRAINT fk_campaigns_created_by
        FOREIGN KEY (created_by) REFERENCES app_users(id),

    ADD CONSTRAINT fk_campaigns_cancelled_by
        FOREIGN KEY (cancelled_by) REFERENCES app_users(id),

    ADD CONSTRAINT chk_campaigns_delivery_time_mode
        CHECK (
            delivery_time_mode = 'NONE'
            OR send_mode = 'INDIVIDUAL'
        );