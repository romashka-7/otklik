CREATE TABLE received_tracking_events (
    event_id uuid PRIMARY KEY,
    message_code varchar(128) NOT NULL,
    link_code varchar(128),
    occurred_at timestamptz NOT NULL
);

CREATE INDEX ix_received_tracking_message ON received_tracking_events(message_code);
