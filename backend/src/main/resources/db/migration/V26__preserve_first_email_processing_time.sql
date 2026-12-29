ALTER TABLE test_email_jobs ADD COLUMN first_started_at timestamptz;

UPDATE test_email_jobs
SET first_started_at = started_at
WHERE started_at IS NOT NULL;
