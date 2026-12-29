ALTER TABLE received_tracking_events ADD COLUMN ip inet;

CREATE INDEX ix_received_tracking_ip_expiry ON received_tracking_events (occurred_at)
    WHERE ip IS NOT NULL;
