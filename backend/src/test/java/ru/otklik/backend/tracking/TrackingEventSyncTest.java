package ru.otklik.backend.tracking;

import org.junit.jupiter.api.Test;
import ru.otklik.backend.repository.TestEmailJobRepository;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TrackingEventSyncTest {
    private final TrackingClient client = mock(TrackingClient.class);
    private final TestEmailJobRepository jobs = mock(TestEmailJobRepository.class);
    private final TrackingEventSync sync = new TrackingEventSync(client, jobs);

    @Test
    void storesIpBeforeAcknowledgingAndAcceptsOlderEvents() throws Exception {
        var events = JsonMapper.builder().build().readValue("""
                [
                  {"id":"00000000-0000-0000-0000-000000000001","code":"a","time":"2026-01-01T10:00:00Z"},
                  {"id":"00000000-0000-0000-0000-000000000002","code":"b","link":"c",
                   "time":"2026-01-01T10:01:00Z","ip":"2001:db8::1"}
                ]
                """, TrackingClient.Event[].class);
        when(client.configured()).thenReturn(true);
        when(client.pending()).thenReturn(events);

        sync.receive();

        var order = inOrder(jobs, client);
        order.verify(jobs).storeTrackingEvent(events[0].id(), "a", null, events[0].time(), null);
        order.verify(jobs).storeTrackingEvent(events[1].id(), "b", "c", events[1].time(), "2001:db8::1");
        order.verify(client).acknowledge(List.of(events[0].id(), events[1].id()));
    }

    @Test
    void failedSaveLeavesEventPending() throws Exception {
        var event = new TrackingClient.Event(UUID.randomUUID(), "a", null, Instant.now(), "192.0.2.1");
        when(client.configured()).thenReturn(true);
        when(client.pending()).thenReturn(new TrackingClient.Event[]{event});
        when(jobs.storeTrackingEvent(any(), any(), any(), any(), any())).thenThrow(IllegalStateException.class);

        assertThrows(IllegalStateException.class, sync::receive);
        verify(client, never()).acknowledge(anyList());
    }
}
