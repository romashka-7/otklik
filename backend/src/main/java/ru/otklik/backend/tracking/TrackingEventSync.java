package ru.otklik.backend.tracking;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import ru.otklik.backend.repository.TestEmailJobRepository;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.UUID;

@Component
public class TrackingEventSync {
    private final TrackingClient client;
    private final TestEmailJobRepository jobs;

    public TrackingEventSync(TrackingClient client, TestEmailJobRepository jobs) {
        this.client = client;
        this.jobs = jobs;
    }

    @Scheduled(fixedDelayString = "${otklik.tracking.poll-delay-ms:10000}")
    public void receive() throws IOException {
        if (!client.configured()) return;
        try {
            Instant pollStartedAt = Instant.now();
            var ids = new ArrayList<UUID>();
            for (var event : client.pending()) {
                jobs.storeTrackingEvent(event.id(), event.code(), event.link(), event.time(), event.ip());
                ids.add(event.id());
            }
            if (!ids.isEmpty()) {
                client.acknowledge(ids);
            }
            jobs.recordSuccessfulTrackingSync(pollStartedAt);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        }
    }
}
