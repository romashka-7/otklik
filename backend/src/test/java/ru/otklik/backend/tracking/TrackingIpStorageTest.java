package ru.otklik.backend.tracking;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.repository.TestEmailJobRepository;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class TrackingIpStorageTest {
    @Autowired TestEmailJobRepository jobs;
    @Autowired JdbcTemplate jdbc;

    @Test
    void expirationKeepsTheEventAndReplayCannotRestoreItsIp() {
        var old = UUID.randomUUID();
        var recent = UUID.randomUUID();
        var now = Instant.now();
        var yesterday = now.minus(Duration.ofDays(1));
        assertEquals(1, jobs.storeTrackingEvent(old, "message", null, yesterday, "192.0.2.1"));
        assertEquals(1, jobs.storeTrackingEvent(recent, "message", "link", now, "2001:db8::1"));
        assertEquals("192.0.2.1", ip(old));

        new TrackingIpCleanup(jdbc, Duration.ofHours(12)).clearExpiredIps();

        assertEquals(0, jobs.storeTrackingEvent(old, "message", null, yesterday, "192.0.2.1"));
        assertNull(ip(old));
        assertEquals("2001:db8::1", ip(recent));
    }

    private String ip(UUID eventId) {
        return jdbc.queryForObject("SELECT host(ip) FROM received_tracking_events WHERE event_id = ?",
                String.class, eventId);
    }
}
