CREATE TABLE test_email_jobs (
    id UUID PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES app_users(id),
    campaign_id BIGINT NOT NULL REFERENCES campaigns(id),
    recipient VARCHAR(255) NOT NULL,
    from_email VARCHAR(255) NOT NULL,
    from_name VARCHAR(255),
    subject TEXT NOT NULL,
    html_body TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'QUEUED'
        CHECK (status IN ('QUEUED', 'SENDING', 'SENT', 'FAILED', 'UNKNOWN')),
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    error_code VARCHAR(100)
);

CREATE INDEX idx_test_email_jobs_user_time
    ON test_email_jobs(user_id, accepted_at);
CREATE INDEX idx_test_email_jobs_queue
    ON test_email_jobs(accepted_at, id) WHERE status = 'QUEUED';
CREATE INDEX idx_test_email_jobs_sending
    ON test_email_jobs(started_at) WHERE status = 'SENDING';
