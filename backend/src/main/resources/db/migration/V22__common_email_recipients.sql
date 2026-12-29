ALTER TABLE test_email_jobs
    ALTER COLUMN recipient DROP NOT NULL,
    ADD COLUMN blind_recipients jsonb,
    ADD CONSTRAINT chk_email_job_recipients CHECK (
        (recipient IS NOT NULL AND blind_recipients IS NULL)
        OR (
            recipient IS NULL AND dispatch_id IS NOT NULL
            AND blind_recipients IS NOT NULL
            AND CASE WHEN jsonb_typeof(blind_recipients) = 'array'
                     THEN jsonb_array_length(blind_recipients) > 0
                     ELSE false END
        )
    );
