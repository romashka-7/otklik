CREATE TABLE tracking_sync_state (
    singleton boolean PRIMARY KEY CHECK (singleton),
    last_synced_at timestamptz
);

INSERT INTO tracking_sync_state (singleton) VALUES (true);
