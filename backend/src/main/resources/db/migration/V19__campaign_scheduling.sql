ALTER TABLE campaign_dispatches ADD COLUMN scheduled_at timestamptz;

CREATE INDEX ix_campaign_dispatches_scheduled_at ON campaign_dispatches(scheduled_at)
    WHERE scheduled_at IS NOT NULL;

ALTER TABLE test_email_jobs DROP CONSTRAINT test_email_jobs_status_check;
ALTER TABLE test_email_jobs ADD CONSTRAINT test_email_jobs_status_check
    CHECK (status IN ('SCHEDULED', 'QUEUED', 'SENDING', 'SENT', 'FAILED', 'UNKNOWN'));
