package ru.otklik.backend.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.otklik.backend.model.CampaignDispatch;

import java.time.Instant;
import java.util.UUID;

public interface CampaignReportRepository extends JpaRepository<CampaignDispatch, UUID> {
    String FILTERED_DISPATCHES = """
            FROM campaigns c
            JOIN projects p ON p.id = c.project_id
            JOIN campaign_dispatches d ON d.campaign_id = c.id
            CROSS JOIN LATERAL (
                SELECT min(j.finished_at) FILTER (WHERE j.status = 'SENT') AS first_sent_at,
                       min(j.first_started_at) AS first_started_at,
                       count(*) AS total,
                       count(*) FILTER (WHERE j.status = 'FAILED') AS failed,
                       count(*) FILTER (WHERE j.status = 'SENT') AS sent,
                       count(*) FILTER (WHERE j.status = 'CANCELLED') AS cancelled,
                       count(*) FILTER (WHERE j.status = 'SKIPPED') AS skipped,
                       count(*) FILTER (WHERE j.status = 'SCHEDULED') AS scheduled,
                       count(*) FILTER (WHERE j.status = 'QUEUED') AS queued,
                       count(*) FILTER (WHERE j.status = 'SENDING') AS sending
                FROM test_email_jobs j
                WHERE j.dispatch_id = d.id
            ) totals
            CROSS JOIN LATERAL (
                SELECT COALESCE(totals.first_sent_at,
                    CASE WHEN totals.failed > 0 AND totals.failed + totals.skipped = totals.total
                         THEN totals.first_started_at END
                ) AS report_at
            ) period
            WHERE c.project_id = :projectId
              AND (CAST(:campaignId AS bigint) IS NULL OR c.id = :campaignId)
              AND NOT p.is_archived
              AND c.deleted_at IS NULL
              AND period.report_at IS NOT NULL
              AND (CAST(:periodStart AS timestamptz) IS NULL
                   OR (period.report_at >= :periodStart AND period.report_at < :periodEnd))
            """;

    @Query(value = """
            WITH report_campaigns AS (
                SELECT c.id, c.name, d.id AS dispatch_id, totals.first_sent_at, period.report_at,
                       totals.sent, totals.failed, totals.cancelled,
                       CASE
                           WHEN totals.failed > 0 AND totals.failed + totals.skipped = totals.total THEN 'FAILED'
                           WHEN c.cancellation_requested_at IS NOT NULL AND totals.sending > 0 THEN 'CANCELLING'
                           WHEN c.cancellation_requested_at IS NOT NULL AND totals.sent + totals.skipped < totals.total
                               THEN 'PARTIALLY_CANCELLED'
                           WHEN totals.scheduled > 0 OR totals.queued > 0 OR totals.sending > 0 THEN 'SENDING'
                           ELSE 'COMPLETED'
                       END AS status
            """ + FILTERED_DISPATCHES + """
            )
            SELECT r.id AS "campaignId", r.name, r.status, r.first_sent_at AS "firstSentAt",
                   r.report_at AS "reportAt", r.sent AS "sentMessages",
                   r.failed AS "failedMessages", r.cancelled AS "cancelledMessages",
                   metrics.opened AS "uniqueOpenedMessages", metrics.clicked AS "uniqueClickedMessages"
            FROM report_campaigns r
            CROSS JOIN LATERAL (
                SELECT count(DISTINCT j.id) AS opened,
                       count(DISTINCT j.id) FILTER (WHERE e.link_code IS NOT NULL) AS clicked
                FROM test_email_jobs j
                JOIN received_tracking_events e ON e.message_code = j.open_code
                WHERE j.dispatch_id = r.dispatch_id AND j.status = 'SENT'
            ) metrics
            ORDER BY r.report_at DESC, r.id DESC
            """, countQuery = "SELECT count(*) " + FILTERED_DISPATCHES, nativeQuery = true)
    Page<ReportRow> report(@Param("projectId") Long projectId, @Param("campaignId") Long campaignId,
                           @Param("periodStart") Instant periodStart, @Param("periodEnd") Instant periodEnd,
                           Pageable pageable);

    interface ReportRow {
        long getCampaignId();
        String getName();
        String getStatus();
        Instant getFirstSentAt();
        Instant getReportAt();
        long getSentMessages();
        long getFailedMessages();
        long getCancelledMessages();
        long getUniqueOpenedMessages();
        long getUniqueClickedMessages();
    }
}
