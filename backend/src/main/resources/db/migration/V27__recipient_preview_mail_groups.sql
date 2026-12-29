ALTER TABLE recipient_preview_items
    ALTER COLUMN employee_id DROP NOT NULL,
    DROP CONSTRAINT chk_recipient_preview_item_content,
    ADD CONSTRAINT chk_recipient_preview_item_content
        CHECK (
            (
                kind = 'accepted'
                    AND full_name IS NOT NULL
                    AND email IS NOT NULL
                    AND rejection_code IS NULL
                    AND rejection_message IS NULL
                )
                OR
            (
                kind = 'rejected'
                    AND full_name IS NULL
                    AND ((employee_id IS NULL) = (email IS NOT NULL))
                    AND rejection_code IS NOT NULL
                    AND rejection_message IS NOT NULL
                )
            );
