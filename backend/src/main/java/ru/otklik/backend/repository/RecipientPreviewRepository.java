package ru.otklik.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import ru.otklik.backend.model.RecipientPreview;

import java.util.Optional;
import java.util.UUID;

public interface RecipientPreviewRepository extends JpaRepository<RecipientPreview, UUID> {

    Optional<RecipientPreview> findByIdAndCampaignIdAndOwnerId(
            UUID id,
            Long campaignId,
            Long ownerId
    );

    @Query(value = """
            SELECT revision
            FROM recipient_access_revision
            WHERE id = 1
            """, nativeQuery = true)
    long getCurrentAccessRevision();
}