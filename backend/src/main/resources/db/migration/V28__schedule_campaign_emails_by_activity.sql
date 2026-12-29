ALTER TABLE campaign_dispatches
    ADD COLUMN activity_send_date DATE,
    ADD COLUMN activity_time_zone VARCHAR(64),
    ADD COLUMN activity_standard_time TIME,
    ADD CONSTRAINT chk_dispatch_activity_schedule
        CHECK (num_nonnulls(activity_send_date, activity_time_zone, activity_standard_time) IN (0, 3));

ALTER TABLE test_email_jobs
    ADD COLUMN recipient_employee_id BIGINT REFERENCES employees(id),
    ADD COLUMN send_not_before TIMESTAMPTZ;

CREATE INDEX ix_campaign_scheduled_jobs
    ON test_email_jobs(dispatch_id, send_not_before) WHERE status = 'SCHEDULED';

CREATE INDEX ix_campaign_job_recipient_employee
    ON test_email_jobs(recipient_employee_id) WHERE status = 'SENT' AND recipient_employee_id IS NOT NULL;
