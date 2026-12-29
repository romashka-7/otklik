package ru.otklik.backend.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.otklik.backend.model.Campaign;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;
import java.util.UUID;


public interface CampaignRepository extends JpaRepository<Campaign, Long> {
    List<Campaign> findByProject_Id(Long projectId);
    Page<Campaign> findByProject_Id(Long projectId, Pageable pageable);

    Optional<Campaign> findByParentCampaignIdAndReminderKey(Long parentCampaignId, UUID reminderKey);
    List<Campaign> findAllByParentCampaignId(Long parentCampaignId);

    @Query(value = """
            SELECT EXISTS (
                SELECT 1 FROM campaigns c
                JOIN test_email_jobs j ON j.campaign_id = c.id
                WHERE (c.id = :campaignId OR c.parent_campaign_id = :campaignId)
                  AND j.status IN ('SCHEDULED', 'QUEUED', 'SENDING')
            )
            """, nativeQuery = true)
    boolean hasActiveEmailJobs(@Param("campaignId") Long campaignId);

    @Query(value = """
            SELECT EXISTS (
                SELECT 1 FROM campaigns
                WHERE parent_campaign_id = :parentId AND reminder_key = :key AND deleted_at IS NOT NULL
            )
            """, nativeQuery = true)
    boolean hasDeletedReminder(@Param("parentId") Long parentId, @Param("key") UUID key);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM Campaign c WHERE c.parentCampaignId = :parentId ORDER BY c.id")
    List<Campaign> findRemindersForUpdate(@Param("parentId") Long parentId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query(
            """
            SELECT c
            FROM Campaign c
            WHERE c.id = :campaignId
            """)
    Optional<Campaign> findByIdForUpdate(
            @Param("campaignId") Long campaignId
    );
}
