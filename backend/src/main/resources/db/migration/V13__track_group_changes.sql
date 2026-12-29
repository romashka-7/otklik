CREATE TRIGGER recipient_revision_mailing_groups
    AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE
    ON mailing_groups
    FOR EACH STATEMENT
    EXECUTE FUNCTION bump_recipient_access_revision();

CREATE TRIGGER recipient_revision_mailing_group_members
    AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE
    ON mailing_group_members
    FOR EACH STATEMENT
    EXECUTE FUNCTION bump_recipient_access_revision();