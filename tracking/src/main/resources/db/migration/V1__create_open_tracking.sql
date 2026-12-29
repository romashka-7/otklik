CREATE TABLE tracking_open_codes (
    code VARCHAR(128) PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_tracking_open_code
        CHECK (code ~ '^[A-Za-z0-9_-]{22,128}$')
    );

CREATE TABLE tracking_open_events (
    event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(128) NOT NULL REFERENCES tracking_open_codes(code),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_tracking_open_events_code
    ON tracking_open_events(code);