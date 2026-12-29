package ru.otklik.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.model.CampaignDispatch;
import ru.otklik.backend.model.TestEmailJob;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TestEmailJobRepository extends JpaRepository<TestEmailJob, UUID> {
    String REMINDER_SOURCE_MATCH = """
            (
                original.recipient_employee_id = e.id
                OR (
                    original.recipient_employee_id IS NULL AND original.recipient = e.email
                    AND e.created_at <= original.accepted_at AND e.updated_at <= original.accepted_at
                    AND NOT EXISTS (
                        SELECT 1 FROM jsonb_array_elements_text(
                            COALESCE(parent.recipient_filter -> 'mailGroupEmails', CAST('[]' AS jsonb))
                        ) group_email(address)
                        WHERE lower(group_email.address) = lower(original.recipient)
                    )
                )
            )
            """;

    @Query(value = """
            SELECT DISTINCT e.id
            FROM campaigns parent
            JOIN test_email_jobs original
              ON original.campaign_id = parent.id AND original.dispatch_id IS NOT NULL
            JOIN employees e ON
            """ + REMINDER_SOURCE_MATCH + """
            WHERE parent.id = :campaignId AND parent.deleted_at IS NULL
            ORDER BY e.id
            """, nativeQuery = true)
    java.util.List<Long> findReminderSourceEmployeeIds(@Param("campaignId") Long campaignId);

    @Query(value = """
            SELECT count(*) FROM test_email_jobs
            WHERE user_id = :userId AND dispatch_id IS NULL
              AND accepted_at > clock_timestamp() - interval '60 seconds'
            """, nativeQuery = true)
    long countRecentlyAccepted(@Param("userId") Long userId);

    @Query(value = """
            SELECT * FROM test_email_jobs
            WHERE status = 'QUEUED'
            ORDER BY accepted_at, id
            LIMIT 1 FOR UPDATE SKIP LOCKED
            """, nativeQuery = true)
    Optional<TestEmailJob> findNextQueuedForUpdate();

    @Query(value = """
            SELECT * FROM test_email_jobs
            WHERE status = 'QUEUED' AND dispatch_id IS NULL
            ORDER BY accepted_at, id
            LIMIT 1 FOR UPDATE SKIP LOCKED
            """, nativeQuery = true)
    Optional<TestEmailJob> findNextTestJobForUpdate();

    @Query(value = """
            SELECT * FROM test_email_jobs
            WHERE id = :id AND dispatch_id IS NOT NULL AND status = 'QUEUED'
            FOR UPDATE
            """, nativeQuery = true)
    Optional<TestEmailJob> findCampaignJobForUpdate(@Param("id") UUID id);

    interface PendingPublication {
        UUID getId();
        boolean getHighPriority();
    }

    @Query(value = """
            SELECT j.id, (d.recipient_count <=
            """ + CampaignDispatch.HIGH_PRIORITY_RECIPIENT_LIMIT + """
            ) AS "highPriority"
            FROM test_email_jobs j JOIN campaign_dispatches d ON d.id = j.dispatch_id
            WHERE j.status = 'QUEUED' AND j.rabbit_published_at IS NULL
            ORDER BY "highPriority" DESC, j.accepted_at, j.id
            LIMIT 32
            """, nativeQuery = true)
    java.util.List<PendingPublication> findPendingPublications();

    @Query(value = """
            SELECT EXISTS (
                SELECT 1 FROM test_email_jobs
                WHERE dispatch_id IS NOT NULL AND campaign_id <> :campaignId
                  AND status IN ('QUEUED', 'SENDING')
            )
            """, nativeQuery = true)
    boolean hasActiveCampaignEmailJobs(@Param("campaignId") Long campaignId);

    @Query(value = """
            SELECT EXISTS (
                SELECT 1
                FROM test_email_jobs j
                JOIN campaign_dispatches d ON d.id = j.dispatch_id
                WHERE j.campaign_id <> :campaignId AND j.status = 'SCHEDULED'
                  AND date_trunc('minute', COALESCE(j.send_not_before, d.scheduled_at)) IN (:plannedMinutes)
            )
            """, nativeQuery = true)
    boolean hasScheduledEmailInMinutes(@Param("campaignId") Long campaignId,
                                       @Param("plannedMinutes") List<Instant> plannedMinutes);

    @Transactional
    @Modifying
    @Query(value = """
            UPDATE test_email_jobs SET rabbit_published_at = clock_timestamp()
            WHERE id = :id AND rabbit_published_at IS NULL
            """, nativeQuery = true)
    void markRabbitPublished(@Param("id") UUID id);

    @Modifying
    @Query(value = """
            WITH campaign_state AS (
                SELECT c.cancellation_requested_at IS NOT NULL AS cancelled
                FROM campaigns c JOIN test_email_jobs j ON j.campaign_id = c.id
                WHERE j.id = :id AND j.dispatch_id IS NOT NULL
                FOR UPDATE OF c
            )
            UPDATE test_email_jobs j
            SET status = CASE WHEN c.cancelled THEN 'CANCELLED' ELSE 'QUEUED' END,
                started_at = CASE WHEN c.cancelled THEN j.started_at ELSE NULL END,
                finished_at = CASE WHEN c.cancelled THEN clock_timestamp() ELSE NULL END
            FROM campaign_state c
            WHERE j.id = :id AND j.status = 'SENDING'
            """, nativeQuery = true)
    int releaseCampaignJob(@Param("id") UUID id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            UPDATE test_email_jobs
            SET status = 'SENDING',
                started_at = statement_timestamp(),
                first_started_at = COALESCE(first_started_at, statement_timestamp())
            WHERE id = :id AND status = 'QUEUED'
            """, nativeQuery = true)
    int markSending(@Param("id") UUID id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            UPDATE test_email_jobs
            SET status = :status, finished_at = clock_timestamp(), error_code = :errorCode
            WHERE id = :id AND status IN ('SENDING', 'UNKNOWN')
            """, nativeQuery = true)
    int finish(@Param("id") UUID id, @Param("status") String status, @Param("errorCode") String errorCode);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            UPDATE test_email_jobs
            SET status = 'UNKNOWN', error_code = 'WORKER_RESULT_UNKNOWN'
            WHERE status = 'SENDING'
              AND started_at < clock_timestamp() - interval '10 minutes'
            """, nativeQuery = true)
    int markStaleUnknown();

    @Transactional
    @Modifying
    @Query(value = """
            WITH due AS (
                SELECT d.id AS dispatch_id, d.scheduled_at, c.project_id, c.parent_campaign_id, c.reminder_audience
                FROM campaign_dispatches d
                JOIN campaigns c ON c.id = d.campaign_id
                WHERE c.deleted_at IS NULL AND c.cancellation_requested_at IS NULL
                  AND c.status IN ('SCHEDULED', 'QUEUED', 'SENDING')
                  AND d.scheduled_at <= statement_timestamp()
                  AND EXISTS (
                      SELECT 1 FROM test_email_jobs j
                      WHERE j.dispatch_id = d.id AND j.status = 'SCHEDULED'
                        AND COALESCE(j.send_not_before, d.scheduled_at) <= statement_timestamp()
                  )
                ORDER BY d.scheduled_at, d.id
                LIMIT 20 FOR UPDATE OF c SKIP LOCKED
            ), ready AS (
                SELECT j.id, CASE WHEN due.reminder_audience <> 'NOT_OPENED' OR EXISTS (
                    SELECT 1
                    FROM campaigns parent
                    JOIN test_email_jobs original ON original.campaign_id = parent.id
                    JOIN employees e ON e.id = j.recipient_employee_id
                    JOIN projects p ON p.id = due.project_id
                    WHERE parent.id = due.parent_campaign_id AND parent.project_id = due.project_id
                      AND original.dispatch_id IS NOT NULL AND original.status = 'SENT'
                      AND e.email = j.recipient AND NOT e.is_dismissed AND NOT e.is_masked
                      AND (
                          NOT p.is_restricted OR EXISTS (
                              SELECT 1 FROM employee_departments ed
                              JOIN project_restrictions pr ON pr.department_id = ed.department_id
                              WHERE ed.employee_id = e.id AND pr.project_id = p.id
                          )
                      )
                      AND NOT EXISTS (
                          SELECT 1 FROM received_tracking_events event WHERE event.message_code = original.open_code
                      )
                      AND
            """ + REMINDER_SOURCE_MATCH + """
                ) THEN 'QUEUED' ELSE 'SKIPPED' END AS next_status
                FROM due
                JOIN test_email_jobs j ON j.dispatch_id = due.dispatch_id
                WHERE j.status = 'SCHEDULED'
                  AND COALESCE(j.send_not_before, due.scheduled_at) <= statement_timestamp()
            )
            UPDATE test_email_jobs j
            SET status = ready.next_status,
                finished_at = CASE WHEN ready.next_status = 'SKIPPED' THEN statement_timestamp() ELSE j.finished_at END
            FROM ready
            WHERE j.id = ready.id AND j.status = 'SCHEDULED'
            """, nativeQuery = true)
    int enqueueDueCampaignJobs();

    @Modifying
    @Query(value = """
            UPDATE test_email_jobs
            SET status = 'CANCELLED', finished_at = statement_timestamp()
            WHERE dispatch_id = :dispatchId AND status IN ('SCHEDULED', 'QUEUED')
            """, nativeQuery = true)
    int cancelWaitingJobs(@Param("dispatchId") UUID dispatchId);

    @Transactional
    @Modifying
    @Query(value = """
            WITH outcomes AS (
                SELECT c.id, c.status AS previous_status,
                       CASE
                           WHEN c.cancellation_requested_at IS NOT NULL THEN
                               CASE
                                   WHEN totals.active > 0 THEN 'CANCELLING'
                                   WHEN totals.sent + totals.skipped = totals.total THEN 'COMPLETED'
                                   WHEN totals.sent > 0 THEN 'PARTIALLY_CANCELLED'
                                   ELSE 'CANCELLED'
                               END
                           WHEN totals.scheduled = totals.total THEN 'SCHEDULED'
                           WHEN totals.queued = totals.total THEN 'QUEUED'
                           WHEN totals.active > 0 THEN 'SENDING'
                           ELSE 'COMPLETED'
                       END AS final_status
                FROM campaigns c
                JOIN campaign_dispatches d ON d.campaign_id = c.id
                CROSS JOIN LATERAL (
                    SELECT count(*) AS total,
                           count(*) FILTER (WHERE j.status = 'SCHEDULED') AS scheduled,
                           count(*) FILTER (WHERE j.status = 'QUEUED') AS queued,
                           count(*) FILTER (WHERE j.status = 'SENDING') AS sending,
                           count(*) FILTER (WHERE j.status = 'SENT') AS sent,
                           count(*) FILTER (WHERE j.status = 'SKIPPED') AS skipped,
                           count(*) FILTER (WHERE j.status IN ('SCHEDULED', 'QUEUED', 'SENDING')) AS active
                    FROM test_email_jobs j
                    WHERE j.dispatch_id = d.id
                ) totals
                WHERE c.deleted_at IS NULL
                  AND c.status IN ('SCHEDULED', 'QUEUED', 'SENDING', 'CANCELLING', 'CANCELLED', 'PARTIALLY_CANCELLED')
                  AND totals.total > 0
            )
            UPDATE campaigns c
            SET status = o.final_status, updated_at = statement_timestamp()
            FROM outcomes o
            WHERE c.id = o.id AND c.status = o.previous_status AND c.status <> o.final_status
            """, nativeQuery = true)
    int syncCampaignStatuses();

    interface DispatchCounts {
        int getTotal();
        int getCancelled();
        int getScheduled();
        int getQueued();
        int getSending();
        int getSent();
        int getFailed();
        int getUnknown();
        int getSkipped();
    }

    @Query(value = """
            SELECT count(*) AS total,
                   count(*) FILTER (WHERE status = 'SCHEDULED') AS scheduled,
                   count(*) FILTER (WHERE status = 'QUEUED') AS queued,
                   count(*) FILTER (WHERE status = 'SENDING') AS sending,
                   count(*) FILTER (WHERE status = 'SENT') AS sent,
                   count(*) FILTER (WHERE status = 'FAILED') AS failed,
                   count(*) FILTER (WHERE status = 'UNKNOWN') AS unknown,
                   count(*) FILTER (WHERE status = 'CANCELLED') AS cancelled,
                   count(*) FILTER (WHERE status = 'SKIPPED') AS skipped
            FROM test_email_jobs WHERE dispatch_id = :dispatchId
            """, nativeQuery = true)
    DispatchCounts countDispatchJobs(@Param("dispatchId") UUID dispatchId);

    @Transactional
    @Modifying
    @Query(value = """
            INSERT INTO received_tracking_events(event_id, message_code, link_code, occurred_at, ip)
            VALUES (:id, :code, :link, :time, CAST(:ip AS inet))
            ON CONFLICT (event_id) DO NOTHING
            """, nativeQuery = true)
    int storeTrackingEvent(UUID id, String code, String link, Instant time, String ip);

    interface EmployeeOpening {
        Long getEmployeeId();
        Instant getOpenedAt();
    }

    @Query(value = """
            WITH recipients AS (
                SELECT e.id, e.email, e.created_at, e.updated_at
                FROM employees e
                JOIN jsonb_array_elements_text(CAST(:employeeIds AS jsonb)) ids(id)
                  ON e.id = CAST(ids.id AS bigint)
            ), sent_jobs AS NOT MATERIALIZED (
                SELECT j.id, j.recipient_employee_id, j.recipient, j.open_code, j.accepted_at, c.recipient_filter
                FROM campaigns c
                JOIN test_email_jobs j ON j.campaign_id = c.id
                WHERE c.deleted_at IS NULL AND c.send_mode = 'INDIVIDUAL'
                  AND j.dispatch_id IS NOT NULL AND j.status = 'SENT' AND j.open_code IS NOT NULL
            ), employee_jobs AS (
                SELECT r.id AS employee_id, j.id, j.open_code
                FROM sent_jobs j JOIN recipients r ON r.id = j.recipient_employee_id
                UNION ALL
                SELECT r.id AS employee_id, j.id, j.open_code
                FROM sent_jobs j JOIN recipients r ON r.email = j.recipient
                WHERE j.recipient_employee_id IS NULL
                  AND r.created_at <= j.accepted_at AND r.updated_at <= j.accepted_at
                  AND NOT EXISTS (
                      SELECT 1 FROM jsonb_array_elements_text(
                          COALESCE(j.recipient_filter -> 'mailGroupEmails', CAST('[]' AS jsonb))
                      ) group_email(address)
                      WHERE lower(group_email.address) = lower(j.recipient)
                  )
            )
            SELECT j.employee_id AS "employeeId", min(e.occurred_at) AS "openedAt"
            FROM employee_jobs j
            JOIN received_tracking_events e ON e.message_code = j.open_code
            WHERE e.link_code IS NULL
            GROUP BY j.employee_id, j.id
            """, nativeQuery = true)
    List<EmployeeOpening> findEmployeeFirstOpenings(@Param("employeeIds") String employeeIds);

    interface CampaignMetrics {
        long getSentMessages();
        long getUniqueOpenedMessages();
        long getUniqueClickedMessages();
        Instant getLastSyncedAt();
    }

    @Query(value = """
            SELECT count(DISTINCT j.id) AS "sentMessages",
                   count(DISTINCT j.id) FILTER (WHERE e.event_id IS NOT NULL) AS "uniqueOpenedMessages",
                   count(DISTINCT j.id) FILTER (WHERE e.link_code IS NOT NULL) AS "uniqueClickedMessages",
                   (SELECT last_synced_at FROM tracking_sync_state WHERE singleton) AS "lastSyncedAt"
            FROM test_email_jobs j
            LEFT JOIN received_tracking_events e ON e.message_code = j.open_code
            WHERE j.campaign_id = :campaignId AND j.dispatch_id IS NOT NULL AND j.status = 'SENT'
            """, nativeQuery = true)
    CampaignMetrics campaignMetrics(@Param("campaignId") Long campaignId);

    interface CampaignOpeningDynamics {
        Instant getStartedAt();
        Instant getAsOf();
        long getSentMessages();
        long getUniqueOpenedMessages();
        long getOpenedWithin15Minutes();
        long getOpenedWithin30Minutes();
        long getOpenedWithin60Minutes();
    }

    @Query(value = """
            WITH sent_jobs AS (
                SELECT open_code, finished_at
                FROM test_email_jobs
                WHERE campaign_id = :campaignId AND dispatch_id IS NOT NULL AND status = 'SENT'
            ), timing AS (
                SELECT min(finished_at) AS started_at, statement_timestamp() AS as_of
                FROM sent_jobs
            )
            SELECT t.started_at AS "startedAt", t.as_of AS "asOf", counts.*
            FROM timing t
            CROSS JOIN LATERAL (
                SELECT count(*) AS "sentMessages",
                       count(o.opened_at) AS "uniqueOpenedMessages",
                       count(*) FILTER (WHERE o.opened_at <= t.started_at + interval '15 minutes')
                           AS "openedWithin15Minutes",
                       count(*) FILTER (WHERE o.opened_at <= t.started_at + interval '30 minutes')
                           AS "openedWithin30Minutes",
                       count(*) FILTER (WHERE o.opened_at <= t.started_at + interval '60 minutes')
                           AS "openedWithin60Minutes"
                FROM sent_jobs j
                LEFT JOIN LATERAL (
                    SELECT min(e.occurred_at) AS opened_at
                    FROM received_tracking_events e
                    WHERE e.message_code = j.open_code AND e.occurred_at BETWEEN t.started_at AND t.as_of
                ) o ON true
            ) counts
            """, nativeQuery = true)
    CampaignOpeningDynamics campaignOpeningDynamics(@Param("campaignId") Long campaignId);

    interface TestResult {
        String getStatus();
        String getErrorCode();
        Instant getAcceptedAt();
        Instant getFinishedAt();
        boolean getTrackingEnabled();
        Instant getFirstOpenedAt();
        Instant getFirstClickedAt();
        Instant getLastSyncedAt();
    }

    @Query(value = """
            SELECT j.status, j.error_code AS "errorCode", j.accepted_at AS "acceptedAt",
                   j.finished_at AS "finishedAt", (j.open_code IS NOT NULL) AS "trackingEnabled",
                   e.first_opened_at AS "firstOpenedAt", e.first_clicked_at AS "firstClickedAt",
                   s.last_synced_at AS "lastSyncedAt"
            FROM test_email_jobs j
            LEFT JOIN LATERAL (
                SELECT min(occurred_at) AS first_opened_at,
                       min(occurred_at) FILTER (WHERE link_code IS NOT NULL) AS first_clicked_at
                FROM received_tracking_events WHERE message_code = j.open_code
            ) e ON true
            LEFT JOIN tracking_sync_state s
                ON s.singleton AND j.open_code IS NOT NULL AND s.last_synced_at >= j.accepted_at
            WHERE j.id = :id AND j.campaign_id = :campaignId AND j.user_id = :userId
              AND j.dispatch_id IS NULL
            """, nativeQuery = true)
    Optional<TestResult> testResult(@Param("campaignId") Long campaignId, @Param("id") UUID id,
                                    @Param("userId") Long userId);

    @Transactional
    @Modifying
    @Query(value = """
            UPDATE tracking_sync_state
            SET last_synced_at = greatest(last_synced_at, :syncedAt)
            WHERE singleton
            """, nativeQuery = true)
    void recordSuccessfulTrackingSync(@Param("syncedAt") Instant syncedAt);
}
