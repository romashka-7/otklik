CREATE TABLE campaign_dispatches (
    id UUID PRIMARY KEY,
    campaign_id BIGINT NOT NULL UNIQUE REFERENCES campaigns(id),
    idempotency_key UUID NOT NULL,
    recipient_count INTEGER NOT NULL CHECK (recipient_count > 0)
);

ALTER TABLE test_email_jobs
    ADD COLUMN dispatch_id UUID REFERENCES campaign_dispatches(id);

CREATE INDEX ix_email_jobs_dispatch ON test_email_jobs(dispatch_id);
