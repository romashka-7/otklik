ALTER TABLE test_email_jobs
    ADD COLUMN open_code VARCHAR(128);

CREATE UNIQUE INDEX ux_test_email_jobs_open_code
    ON test_email_jobs(open_code)
    WHERE open_code IS NOT NULL;