package ru.otklik.tracking.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.tracking.model.TrackingOpenCode;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface TrackingOpenCodeRepository extends JpaRepository<TrackingOpenCode, String> {

    @Transactional
    @Modifying
    @Query(value = """
            INSERT INTO tracking_open_events (code, ip)
            SELECT c.code, CAST(:ip AS inet)
            FROM tracking_open_codes c
            WHERE c.code = :code
            """, nativeQuery = true)
    int recordOpenIfKnown(@Param("code") String code, @Param("ip") String ip);

    @Transactional
    @Modifying
    @Query(value = """
        INSERT INTO tracking_open_codes (code)
        VALUES (:code)
        ON CONFLICT (code) DO NOTHING
        """, nativeQuery = true)
    int registerOpenCode(@Param("code") String code);

    @Transactional
    @Modifying
    @Query(value = """
            INSERT INTO tracking_links(code, message_code, target_url)
            SELECT :link, code, :url FROM tracking_open_codes WHERE code = :message
            ON CONFLICT DO NOTHING
            """, nativeQuery = true)
    int registerLink(String link, String message, String url);

    @Query(value = """
            SELECT target_url FROM tracking_links WHERE code = :link
            """, nativeQuery = true)
    String target(String link);

    @Transactional
    @Modifying
    @Query(value = """
            INSERT INTO tracking_open_events(code, link_code, ip)
            SELECT message_code, code, CAST(:ip AS inet) FROM tracking_links WHERE code = :link
            """, nativeQuery = true)
    int recordClick(String link, String ip);

    interface Event {
        UUID getId();
        String getCode();
        String getLink();
        Instant getTime();
        String getIp();
    }

    @Query(value = """
            SELECT event_id AS id, code, link_code AS link, occurred_at AS time, host(ip) AS ip
            FROM tracking_open_events WHERE NOT delivered
            ORDER BY occurred_at, event_id LIMIT 100
            """, nativeQuery = true)
    java.util.List<Event> pending();

    @Transactional
    @Modifying
    @Query(value = """
            UPDATE tracking_open_events
            SET delivered = true, ip = NULL
            WHERE event_id IN (:ids)""", nativeQuery = true)
    int acknowledge(List<UUID> ids);
}
