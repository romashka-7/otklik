ALTER TABLE campaigns
    ADD COLUMN parent_campaign_id bigint REFERENCES campaigns(id),
    ADD COLUMN reminder_key uuid,
    ADD CONSTRAINT chk_campaign_reminder_parent_key CHECK (
        (parent_campaign_id IS NULL) = (reminder_key IS NULL)
        AND parent_campaign_id IS DISTINCT FROM id
    ),
    ADD CONSTRAINT uq_campaign_reminder_key UNIQUE (parent_campaign_id, reminder_key);
