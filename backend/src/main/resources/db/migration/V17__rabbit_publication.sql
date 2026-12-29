ALTER TABLE test_email_jobs ADD COLUMN rabbit_published_at timestamptz;

CREATE INDEX ix_campaign_jobs_pending_publication
    ON test_email_jobs(accepted_at, id)
    WHERE status = 'QUEUED' AND dispatch_id IS NOT NULL AND rabbit_published_at IS NULL;
