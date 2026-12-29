ALTER TABLE campaign_dispatches
    ADD COLUMN recipient_send_date DATE,
    ADD COLUMN recipient_local_time TIME,
    ADD CONSTRAINT chk_dispatch_recipient_timezone_schedule CHECK (
        (recipient_send_date IS NULL AND recipient_local_time IS NULL)
        OR (
            recipient_send_date IS NOT NULL AND recipient_local_time IS NOT NULL
            AND scheduled_at IS NOT NULL AND activity_send_date IS NULL
        )
    );
