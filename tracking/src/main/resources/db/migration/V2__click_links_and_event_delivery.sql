CREATE TABLE tracking_links (
    code varchar(128) PRIMARY KEY,
    message_code varchar(128) NOT NULL REFERENCES tracking_open_codes(code),
    target_url text NOT NULL
);

ALTER TABLE tracking_open_events
    ADD COLUMN link_code varchar(128) REFERENCES tracking_links(code),
    ADD COLUMN delivered boolean NOT NULL DEFAULT false;

CREATE INDEX ix_tracking_events_pending ON tracking_open_events(occurred_at,event_id)
    WHERE NOT delivered;
