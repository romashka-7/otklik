package ru.otklik.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.otklik.backend.model.RecipientPreviewItem;

import java.util.List;
import java.util.UUID;

public interface RecipientPreviewItemRepository extends JpaRepository<RecipientPreviewItem, Long> {

    @Query(value = """
            SELECT i.*
            FROM recipient_preview_items i
            WHERE i.preview_id = :previewId
              AND i.kind = :kind
            ORDER BY i.employee_id ASC, i.id ASC
            LIMIT :limit
            OFFSET :offset
            """, nativeQuery = true)
    List<RecipientPreviewItem> findItems(
            @Param("previewId") UUID previewId,
            @Param("kind") String kind,
            @Param("limit") int limit,
            @Param("offset") long offset
    );

    @Modifying
    @Query(value = """
            DELETE FROM recipient_preview_items
            WHERE preview_id IN (
                SELECT id
                FROM recipient_previews
                WHERE expires_at <= CURRENT_TIMESTAMP
            )
            """, nativeQuery = true)
    int deleteExpiredItems();
}