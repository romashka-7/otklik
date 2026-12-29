package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.CampaignActivitySchedule;
import ru.otklik.backend.model.Employee;
import ru.otklik.backend.repository.TestEmailJobRepository;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Component
public class CampaignActivityPlanner {
    private static final long NANOS_PER_HOUR = 3_600_000_000_000L;
    private static final Set<String> TIME_ZONES = ZoneId.getAvailableZoneIds();

    private final TestEmailJobRepository jobs;
    private final ObjectMapper json;

    public CampaignActivityPlanner(TestEmailJobRepository jobs, ObjectMapper json) {
        this.jobs = jobs;
        this.json = json;
    }

    Map<Long, Instant> plan(CampaignActivitySchedule schedule,
                            Map<Long, Employee> employees, Instant now) {
        ZoneId campaignZone = requireTimeZone(schedule.timeZone());
        var date = schedule.sendDate();
        Instant dayStart = date.atStartOfDay(campaignZone).toInstant();
        Instant dayEnd = date.plusDays(1).atStartOfDay(campaignZone).toInstant();
        if (!now.isBefore(dayEnd)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SCHEDULED_AT",
                    "Выбранная дата отправки уже прошла");
        }
        Instant start = now.isAfter(dayStart) ? now : dayStart;
        Instant standardTime = date.atTime(schedule.standardTime()).atZone(campaignZone).toInstant();
        Instant fallback = within(standardTime, start, dayEnd) ? standardTime : start;

        var histories = new HashMap<Long, List<Instant>>();
        for (var opening : jobs.findEmployeeFirstOpenings(json.writeValueAsString(employees.keySet()))) {
            histories.computeIfAbsent(opening.getEmployeeId(), employeeId -> new ArrayList<>())
                    .add(opening.getOpenedAt());
        }

        var times = new HashMap<Long, Instant>();
        for (var employee : employees.values()) {
            ZoneId employeeZone = requireTimeZone(employee.getTimezone());
            List<Instant> openings = histories.get(employee.getId());
            Instant sendAt = start;
            if (openings != null) {
                var localDate = dayStart.atZone(employeeZone).toLocalDate();
                long nanos = typicalTime(openings, employeeZone);
                LocalDateTime localTime = localDate.atStartOfDay().plusNanos(nanos);
                Instant candidate = localTime.atZone(employeeZone).toInstant();
                if (candidate.isBefore(dayStart)) {
                    candidate = localTime.plusDays(1).atZone(employeeZone).toInstant();
                }
                sendAt = within(candidate, start, dayEnd) ? candidate : fallback;
            }
            times.put(employee.getId(), sendAt.truncatedTo(ChronoUnit.MICROS));
        }
        return times;
    }

    static ZoneId requireTimeZone(String zone) {
        if (zone == null || !TIME_ZONES.contains(zone)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TIME_ZONE",
                    "Укажите часовой пояс в формате IANA");
        }
        return ZoneId.of(zone);
    }

    private static boolean within(Instant time, Instant start, Instant end) {
        return !time.isBefore(start) && time.isBefore(end);
    }

    private static long typicalTime(List<Instant> openings, ZoneId zone) {
        long[] times = openings.stream()
                .mapToLong(opened -> opened.atZone(zone).toLocalTime().toNanoOfDay())
                .sorted()
                .toArray();
        if (times.length == 1) {
            return times[0];
        }
        long median = (times[(times.length - 1) / 2] + times[times.length / 2]) / 2;
        return ((median + NANOS_PER_HOUR / 2) / NANOS_PER_HOUR) * NANOS_PER_HOUR;
    }
}
