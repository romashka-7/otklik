package ru.otklik.tracking;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;

@Component
public class TrackingIpCleanup {
    private final JdbcTemplate jdbc;
    private final Duration retention;

    public TrackingIpCleanup(JdbcTemplate jdbc, @Value("${otklik.tracking.ip-retention}") Duration retention) {
        if (retention.isNegative() || retention.isZero()) {
            throw new IllegalArgumentException("otklik.tracking.ip-retention must be positive");
        }
        this.jdbc = jdbc;
        this.retention = retention;
    }

    @Scheduled(fixedDelayString = "PT1H")
    public void clearExpiredIps() {
        jdbc.update("""
                UPDATE tracking_open_events SET ip = NULL
                WHERE NOT delivered AND ip IS NOT NULL AND occurred_at < ?
                """, Timestamp.from(Instant.now().minus(retention)));
    }
}
