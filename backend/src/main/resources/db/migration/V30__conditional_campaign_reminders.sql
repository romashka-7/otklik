ALTER TABLE campaigns
    ADD COLUMN reminder_audience VARCHAR(16) NOT NULL DEFAULT 'ALL',
    ADD CONSTRAINT chk_campaign_reminder_audience CHECK (
        reminder_audience = 'ALL'
        OR (reminder_audience = 'NOT_OPENED' AND parent_campaign_id IS NOT NULL)
    );

ALTER TABLE test_email_jobs DROP CONSTRAINT test_email_jobs_status_check;
ALTER TABLE test_email_jobs ADD CONSTRAINT test_email_jobs_status_check
    CHECK (status IN ('SCHEDULED', 'QUEUED', 'SENDING', 'SENT', 'FAILED', 'UNKNOWN', 'CANCELLED', 'SKIPPED'));
