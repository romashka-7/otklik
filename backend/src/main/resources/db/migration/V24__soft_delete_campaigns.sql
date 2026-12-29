ALTER TABLE campaigns ADD COLUMN deleted_at timestamptz;

CREATE INDEX ix_email_jobs_active_campaign ON test_email_jobs(campaign_id)
    WHERE status IN ('SCHEDULED', 'QUEUED', 'SENDING');
