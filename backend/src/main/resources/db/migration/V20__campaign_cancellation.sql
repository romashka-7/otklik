ALTER TABLE test_email_jobs DROP CONSTRAINT test_email_jobs_status_check;
ALTER TABLE test_email_jobs ADD CONSTRAINT test_email_jobs_status_check
    CHECK (status IN ('SCHEDULED', 'QUEUED', 'SENDING', 'SENT', 'FAILED', 'UNKNOWN', 'CANCELLED'));

ALTER TABLE campaigns ADD COLUMN cancellation_requested_at timestamptz;

CREATE INDEX ix_campaigns_pending_cancellation ON campaigns(id)
    WHERE status IN ('CANCELLING', 'CANCELLED', 'PARTIALLY_CANCELLED');
