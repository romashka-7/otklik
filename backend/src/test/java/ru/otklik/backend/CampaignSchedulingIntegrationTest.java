package ru.otklik.backend;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.TestExecutionListeners;
import org.springframework.test.context.support.DependencyInjectionTestExecutionListener;
import org.springframework.test.context.transaction.TransactionalTestExecutionListener;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import ru.otklik.backend.repository.AppUserRepository;
import ru.otklik.backend.repository.TestEmailJobRepository;
import ru.otklik.backend.service.TestEmailJobService;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "otklik.campaign.rabbit-enabled=false",
        "otklik.campaign.redis-limit-enabled=false",
        "otklik.campaign.schedule-poll-delay-ms=3600000",
        "otklik.test-email.poll-delay-ms=3600000"
})
@TestExecutionListeners({DependencyInjectionTestExecutionListener.class, TransactionalTestExecutionListener.class})
@Transactional
class CampaignSchedulingIntegrationTest {
    private static final String BASE = "/api/v1/campaigns/";
    private static final ZoneId MSK = ZoneId.of("Europe/Moscow");
    private static final ZoneId NSK = ZoneId.of("Asia/Novosibirsk");
    private static final String SELECTION = """
            {"employeeIds":[901,902,903],"departmentIds":[],"groupIds":[],
             "includeChildDepartments":false,"filters":{}}
            """;

    @Autowired JdbcTemplate db;
    @Autowired AppUserRepository users;
    @Autowired WebApplicationContext web;
    @Autowired ObjectMapper json;
    @Autowired EntityManager em;
    @Autowired TestEmailJobRepository jobs;
    @Autowired TestEmailJobService jobService;
    MockMvc mvc;
    LocalDate day;

    @BeforeEach
    void fixtures() {
        day = LocalDate.now(MSK).plusDays(2);
        db.update("""
                INSERT INTO employees(id,person_uid,first_name,last_name,email,timezone,created_at,updated_at)
                VALUES (901,gen_random_uuid(),'Test','First','first@example.test','Europe/Moscow',now()-interval '30 days',now()-interval '30 days'),
                       (902,gen_random_uuid(),'Test','Second','second@example.test','Asia/Novosibirsk',now()-interval '30 days',now()-interval '30 days'),
                       (903,gen_random_uuid(),'Test','Third','third@example.test','Europe/Moscow',now()-interval '30 days',now()-interval '30 days')
                """);
        db.update("INSERT INTO app_users(id,login,role,employee_id) VALUES (901,'activity_test','MANAGER',901)");
        db.update("INSERT INTO projects(id,name) VALUES (901,'Activity'),(902,'Other project')");
        db.update("INSERT INTO project_members(project_id,user_id) VALUES (901,901),(902,901)");
        db.update("INSERT INTO senders(id,project_id,email) VALUES (901,901,'sender@example.test')");
        for (long campaign : List.of(911L, 912L, 913L, 914L, 915L, 916L)) {
            long project = campaign == 916 ? 902 : 901;
            String mode = campaign == 913 ? "COMMON" : "INDIVIDUAL";
            String selection = campaign == 914
                    ? SELECTION.replace("\"filters\":{}", "\"filters\":{},\"mailGroupEmails\":[\"group@example.test\"]")
                    : SELECTION;
            db.update("""
                    INSERT INTO campaigns(id,project_id,name,subject,html_body,send_mode,status,sender_id,recipient_filter)
                    VALUES (?,?,'Schedule','Subject','<p>Text</p>',?,'DRAFT',901,?::jsonb)
                    """, campaign, project, mode, selection);
        }
        var user = users.findById(901L).orElseThrow();
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(user, null, List.of()));
        mvc = MockMvcBuilders.webAppContextSetup(web).build();
    }

    @AfterEach
    void clearAuthentication() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void schedulesByEmployeeDeduplicatesOpeningsAndCancelsWaitingEmails() throws Exception {
        historicalJob(915, 901L, "first@example.test", "first-a", "2026-01-01T11:40:00Z");
        open("first-a", "2026-01-01T17:00:00Z");
        historicalJob(915, 901L, "first@example.test", "first-b", "2026-01-02T13:15:00Z");
        historicalJob(916, 901L, "first@example.test", "first-c", "2026-01-03T14:50:00Z");
        historicalJob(915, null, "second@example.test", "second-legacy", "2026-01-03T05:23:00Z");
        historicalJob(916, 903L, "third@example.test", "other-project", "2026-01-03T12:15:00Z");
        db.update("""
                INSERT INTO received_tracking_events(event_id,message_code,link_code,occurred_at)
                VALUES (gen_random_uuid(),'first-a','tracked-link','2026-01-01T03:00:00Z')
                """);
        UUID key = UUID.randomUUID();
        var initial = mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", key)
                        .contentType("application/json").content(activity(day, "15:00")))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.recipientCount").value(3))
                .andExpect(jsonPath("$.scheduleMode").value("ACTIVITY")).andReturn();
        String dispatchId = json.readTree(initial.getResponse().getContentAsByteArray()).get("dispatchId").asString();
        em.flush();
        em.clear();
        mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", key)
                        .contentType("application/json").content(activity(day, "15:00")))
                .andExpect(status().isAccepted()).andExpect(jsonPath("$.dispatchId").value(dispatchId));
        mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", key)
                        .contentType("application/json").content(activity(day, "16:00")))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("IDEMPOTENCY_CONFLICT"));
        assertEquals(day.atTime(16, 0).atZone(MSK).toInstant(), readyAt(911, 901));
        assertEquals(day.atTime(12, 23).atZone(NSK).toInstant(), readyAt(911, 902));
        assertEquals(day.atTime(15, 15).atZone(MSK).toInstant(), readyAt(911, 903));
        assertEquals(0, jobs.enqueueDueCampaignJobs());

        makeDue(911, 903);
        assertEquals(1, jobs.enqueueDueCampaignJobs());
        jobs.syncCampaignStatuses();
        mvc.perform(get("/api/v1/dispatches/" + dispatchId))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("SENDING"))
                .andExpect(jsonPath("$.scheduled").value(2)).andExpect(jsonPath("$.queued").value(1));
        UUID firstJob = db.queryForObject("""
                SELECT id FROM test_email_jobs WHERE campaign_id=911 AND recipient_employee_id=903
                """, UUID.class);
        assertTrue(jobService.claimCampaignJob(firstJob).isPresent());
        assertTrue(jobService.claimCampaignJob(firstJob).isEmpty());
        jobService.finish(firstJob, true);
        assertTrue(jobService.claimCampaignJob(firstJob).isEmpty());
        mvc.perform(get("/api/v1/projects/901/reports/campaigns").param("campaignId", "911"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].status").value("SENDING"));
        mvc.perform(post(BASE + "911/cancel")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PARTIALLY_CANCELLED")).andExpect(jsonPath("$.cancelled").value(2));
        assertEquals(0, jobs.enqueueDueCampaignJobs());
    }

    @Test
    void previewsAndSchedulesByEmployeeHistoryFromAProjectTheManagerCannotRead() throws Exception {
        db.update("DELETE FROM project_members WHERE project_id=902 AND user_id=901");
        db.update("UPDATE campaigns SET recipient_filter=?::jsonb WHERE id=911",
                SELECTION.replace("[901,902,903]", "[903]"));
        historicalJob(916, 903L, "previous-address@example.test", "other-project-first", "2026-01-03T12:15:00Z");
        open("other-project-first", "2026-01-03T16:00:00Z");
        historicalJob(916, 902L, "second@example.test", "other-employee", "2026-01-03T06:00:00Z");
        historicalJob(913, 903L, "third@example.test", "common-letter", "2026-01-03T07:00:00Z");
        Instant expected = day.atTime(15, 15).atZone(MSK).toInstant();

        mvc.perform(get(BASE + "916")).andExpect(status().isForbidden());
        mvc.perform(post(BASE + "911/dispatch-preview").contentType("application/json")
                        .content(activity(day, "09:00")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.recipientCount").value(1))
                .andExpect(jsonPath("$.plannedStartAt").value(expected.toString()));
        mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", UUID.randomUUID())
                        .contentType("application/json").content(activity(day, "09:00")))
                .andExpect(status().isAccepted()).andExpect(jsonPath("$.scheduledAt").value(expected.toString()));
        em.flush();
        assertEquals(expected, readyAt(911, 903));
    }

    @Test
    void handlesLegacyScheduledRowsAndUncertainSmtpResult() throws Exception {
        var request = json.writeValueAsString(java.util.Map.of("scheduledAt", Instant.now().plusSeconds(120)));
        mvc.perform(post(BASE + "912/schedule").header("Idempotency-Key", UUID.randomUUID())
                        .contentType("application/json").content(request))
                .andExpect(status().isAccepted()).andExpect(jsonPath("$.scheduleMode").doesNotExist());
        em.flush();
        em.clear();
        db.update("UPDATE test_email_jobs SET send_not_before=NULL WHERE campaign_id=912");
        db.update("UPDATE campaign_dispatches SET scheduled_at=now()-interval '1 minute' WHERE campaign_id=912");
        assertEquals(3, jobs.enqueueDueCampaignJobs());
        UUID job = db.queryForObject("""
                SELECT id FROM test_email_jobs WHERE campaign_id=912 AND recipient_employee_id=901
                """, UUID.class);
        assertTrue(jobService.claimCampaignJob(job).isPresent());
        db.update("UPDATE test_email_jobs SET started_at=now()-interval '11 minutes' WHERE id=?", job);
        jobService.markStaleUnknown();
        assertEquals("UNKNOWN", db.queryForObject("SELECT status FROM test_email_jobs WHERE id=?", String.class, job));
        assertTrue(jobService.claimCampaignJob(job).isEmpty());
    }

    @Test
    void schedulesTheSameLocalTimeAndPersistentlyDistinguishesSchedulingModes() throws Exception {
        UUID key = UUID.randomUUID();
        String request = """
                {"mode":"RECIPIENT_TZ","sendDate":"%s","localTime":"12:00"}
                """.formatted(day);
        var launched = mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", key)
                        .contentType("application/json").content(request))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.recipientCount").value(3))
                .andExpect(jsonPath("$.scheduleMode").value("RECIPIENT_TZ"))
                .andReturn();
        String dispatchId = json.readTree(launched.getResponse().getContentAsByteArray()).get("dispatchId").asString();
        em.flush();
        em.clear();
        assertEquals(day.atTime(12, 0).atZone(MSK).toInstant(), readyAt(911, 901));
        assertEquals(day.atTime(12, 0).atZone(NSK).toInstant(), readyAt(911, 902));
        assertEquals(readyAt(911, 902), db.queryForObject("SELECT scheduled_at FROM campaign_dispatches WHERE campaign_id=911",
                OffsetDateTime.class).toInstant());
        mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", key)
                        .contentType("application/json").content(request))
                .andExpect(status().isAccepted()).andExpect(jsonPath("$.dispatchId").value(dispatchId));
        mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", key)
                        .contentType("application/json").content(request.replace("12:00", "12:30")))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("IDEMPOTENCY_CONFLICT"));
        mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", key)
                        .contentType("application/json").content(activity(day, "12:00")))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("IDEMPOTENCY_CONFLICT"));
        mvc.perform(get("/api/v1/dispatches/" + dispatchId))
                .andExpect(status().isOk()).andExpect(jsonPath("$.scheduleMode").value("RECIPIENT_TZ"));
        makeDue(911, 902);
        assertEquals(1, jobs.enqueueDueCampaignJobs());
        assertEquals(2, db.queryForObject("SELECT count(*) FROM test_email_jobs WHERE campaign_id=911 AND status='SCHEDULED'", Integer.class));
    }

    @Test
    void rejectsPastLocalTimeAndUnattributableRecipients() throws Exception {
        String request = """
                {"mode":"RECIPIENT_TZ","sendDate":"%s","localTime":"12:00"}
                """.formatted(day);
        mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", UUID.randomUUID())
                        .contentType("application/json").content(request.replace(day.toString(), day.minusDays(4).toString())))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_SCHEDULED_AT"));
        for (long id : List.of(913L, 914L)) {
            mvc.perform(post(BASE + id + "/schedule").header("Idempotency-Key", UUID.randomUUID())
                            .contentType("application/json").content(request))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("UNSUPPORTED_SCHEDULE_MODE"));
        }
        db.update("UPDATE employees SET timezone='Invalid/Zone' WHERE id=902");
        em.clear();
        mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", UUID.randomUUID())
                        .contentType("application/json").content(request))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_TIME_ZONE"));
        assertEquals(0, db.queryForObject("SELECT count(*) FROM campaign_dispatches WHERE campaign_id BETWEEN 911 AND 914", Integer.class));
    }

    @Test
    void filtersConditionalReminderAtItsDueTime() throws Exception {
        startParent(911);
        finishOriginal(911, 901, "SENT");
        finishOriginal(911, 902, "SENT");
        finishOriginal(911, 903, "FAILED");
        UUID key = UUID.randomUUID();
        long reminder = createReminder(911, key, "NOT_OPENED");
        assertEquals(reminder, createReminder(911, key, "NOT_OPENED"));
        mvc.perform(post(BASE + "911/reminders").header("Idempotency-Key", key)
                        .contentType("application/json").content(reminderBody("ALL")))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("IDEMPOTENCY_CONFLICT"));
        mvc.perform(get(BASE + "911/reminders")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].audience").value("NOT_OPENED"));
        db.update("""
                INSERT INTO received_tracking_events(event_id,message_code,link_code,occurred_at)
                SELECT gen_random_uuid(),open_code,'late-click',now()
                FROM test_email_jobs WHERE campaign_id=911 AND recipient_employee_id=901
                """);
        makeReminderDue(reminder);
        assertEquals(3, jobs.enqueueDueCampaignJobs());
        jobs.syncCampaignStatuses();
        assertEquals(List.of("SKIPPED", "QUEUED", "SKIPPED"), jobStatuses(reminder));
        UUID dispatchId = db.queryForObject("SELECT id FROM campaign_dispatches WHERE campaign_id=?",
                UUID.class, reminder);
        mvc.perform(get("/api/v1/dispatches/" + dispatchId)).andExpect(status().isOk())
                .andExpect(jsonPath("$.skipped").value(2)).andExpect(jsonPath("$.queued").value(1));
    }

    @Test
    void completesEmptyConditionalReminderAndKeepsUnconditionalBehavior() throws Exception {
        startParent(911);
        for (long id : List.of(901L, 902L, 903L)) {
            finishOriginal(911, id, "SENT");
        }
        db.update("""
                INSERT INTO received_tracking_events(event_id,message_code,occurred_at)
                SELECT gen_random_uuid(),open_code,now() FROM test_email_jobs WHERE campaign_id=911
                """);
        long conditional = createReminder(911, UUID.randomUUID(), "NOT_OPENED");
        long unconditional = createReminder(911, UUID.randomUUID(), null);
        makeReminderDue(conditional);
        makeReminderDue(unconditional);
        assertEquals(6, jobs.enqueueDueCampaignJobs());
        jobs.syncCampaignStatuses();
        assertEquals(List.of("SKIPPED", "SKIPPED", "SKIPPED"), jobStatuses(conditional));
        assertEquals("COMPLETED", db.queryForObject("SELECT status FROM campaigns WHERE id=?", String.class, conditional));
        assertEquals(List.of("QUEUED", "QUEUED", "QUEUED"), jobStatuses(unconditional));
    }

    @Test
    void rejectsConditionalReminderForDraftAndCommonCampaigns() throws Exception {
        startParent(913);
        for (long parentId : List.of(911L, 913L)) {
            mvc.perform(post(BASE + parentId + "/reminders").header("Idempotency-Key", UUID.randomUUID())
                            .contentType("application/json").content(reminderBody("NOT_OPENED")))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("REMINDER_AUDIENCE_UNSUPPORTED"));
        }
    }

    @Test
    void rechecksProjectRestrictionsWhenConditionalReminderBecomesDue() throws Exception {
        startParent(911);
        for (long id : List.of(901L, 902L, 903L)) {
            finishOriginal(911, id, "SENT");
        }
        long reminder = createReminder(911, UUID.randomUUID(), "NOT_OPENED");
        db.update("INSERT INTO departments(id,name,kind) VALUES (901,'Allowed department','DEPARTMENT')");
        db.update("INSERT INTO project_restrictions(project_id,department_id) VALUES (901,901)");
        db.update("INSERT INTO employee_departments(employee_id,department_id) VALUES (901,901)");
        db.update("UPDATE projects SET is_restricted=true WHERE id=901");
        makeReminderDue(reminder);
        assertEquals(3, jobs.enqueueDueCampaignJobs());
        assertEquals(List.of("QUEUED", "SKIPPED", "SKIPPED"), jobStatuses(reminder));
    }

    @Test
    void rejectsUnsupportedRecipientsAndInvalidSchedule() throws Exception {
        for (long id : List.of(913L, 914L)) {
            mvc.perform(post(BASE + id + "/schedule").header("Idempotency-Key", UUID.randomUUID())
                            .contentType("application/json").content(activity(day, "15:00")))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("UNSUPPORTED_SCHEDULE_MODE"));
        }
        mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", UUID.randomUUID())
                        .contentType("application/json").content(activity(day.minusDays(4), "15:00")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_SCHEDULED_AT"));
        mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", UUID.randomUUID())
                        .contentType("application/json").content(activity(day, "15:00").replace("Europe/Moscow", "Wrong/Zone")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_TIME_ZONE"));
        assertEquals(0, db.queryForObject("SELECT count(*) FROM campaign_dispatches WHERE campaign_id BETWEEN 911 AND 914", Integer.class));
    }

    @Test
    void usesStandardTimeWhenAnOpeningRoundsPastMidnight() throws Exception {
        historicalJob(915, 901L, "first@example.test", "late-a", "2026-01-01T20:41:00Z");
        historicalJob(915, 901L, "first@example.test", "late-b", "2026-01-02T20:49:00Z");
        mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", UUID.randomUUID())
                        .contentType("application/json").content(activity(day, "15:00")))
                .andExpect(status().isAccepted());
        em.flush();
        assertEquals(day.atTime(15, 0).atZone(MSK).toInstant(), readyAt(911, 901));
    }


    @Test
    void repeatedImmediateLaunchCreatesOneDispatchAndOneJobPerRecipient() throws Exception {
        UUID key = UUID.randomUUID();
        var first = mvc.perform(post(BASE + "911/send").header("Idempotency-Key", key))
                .andExpect(status().isAccepted()).andReturn();
        String dispatchId = json.readTree(first.getResponse().getContentAsByteArray()).get("dispatchId").asString();
        em.flush();
        em.clear();

        mvc.perform(post(BASE + "911/send").header("Idempotency-Key", key))
                .andExpect(status().isAccepted()).andExpect(jsonPath("$.dispatchId").value(dispatchId));
        mvc.perform(post(BASE + "911/send").header("Idempotency-Key", UUID.randomUUID()))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("CAMPAIGN_NOT_EDITABLE"));
        assertEquals(1, db.queryForObject("SELECT count(*) FROM campaign_dispatches WHERE campaign_id=911", Integer.class));
        assertEquals(List.of(901L, 902L, 903L), db.queryForList("""
                SELECT recipient_employee_id FROM test_email_jobs WHERE campaign_id=911 ORDER BY recipient_employee_id
                """, Long.class));
    }

    @Test
    void recipientsWithoutOpeningHistoryWaitForTheSelectedDay() throws Exception {
        Instant start = day.atStartOfDay(MSK).toInstant();
        String request = activity(day, "15:00");
        mvc.perform(post(BASE + "911/dispatch-preview").contentType("application/json").content(request))
                .andExpect(status().isOk()).andExpect(jsonPath("$.plannedStartAt").value(start.toString()));
        assertEquals(0, db.queryForObject("SELECT count(*) FROM test_email_jobs WHERE campaign_id=911", Integer.class));
        mvc.perform(post(BASE + "911/schedule").header("Idempotency-Key", UUID.randomUUID())
                        .contentType("application/json").content(request))
                .andExpect(status().isAccepted()).andExpect(jsonPath("$.scheduledAt").value(start.toString()));
        em.flush();
        for (long employee : List.of(901L, 902L, 903L)) {
            assertEquals(start, readyAt(911, employee));
        }
        assertEquals(List.of("SCHEDULED", "SCHEDULED", "SCHEDULED"), jobStatuses(911));
    }

    private String activity(LocalDate sendDate, String standardTime) {
        return """
                {"mode":"ACTIVITY","sendDate":"%s","timeZone":"Europe/Moscow","standardTime":"%s"}
                """.formatted(sendDate, standardTime);
    }

    private void historicalJob(long campaignId, Long employeeId, String email, String code, String opening) {
        db.update("""
                INSERT INTO campaign_dispatches(id,campaign_id,idempotency_key,recipient_count)
                VALUES (gen_random_uuid(),?,gen_random_uuid(),3) ON CONFLICT(campaign_id) DO NOTHING
                """, campaignId);
        db.update("""
                INSERT INTO test_email_jobs(id,user_id,campaign_id,dispatch_id,recipient,recipient_employee_id,
                    from_email,subject,html_body,status,finished_at,open_code)
                SELECT gen_random_uuid(),901,?,id,?,?,'sender@example.test','Subject','Text','SENT',now(),?
                FROM campaign_dispatches WHERE campaign_id=?
                """, campaignId, email, employeeId, code, campaignId);
        open(code, opening);
    }

    private void open(String code, String time) {
        db.update("""
                INSERT INTO received_tracking_events(event_id,message_code,occurred_at)
                VALUES (gen_random_uuid(),?,?::timestamptz)
                """, code, time);
    }

    private Instant readyAt(long campaign, long employee) {
        return db.queryForObject("""
                SELECT send_not_before FROM test_email_jobs WHERE campaign_id=? AND recipient_employee_id=?
                """, OffsetDateTime.class, campaign, employee).toInstant();
    }

    private void makeDue(long campaign, long employee) {
        db.update("UPDATE campaign_dispatches SET scheduled_at=now()-interval '1 minute' WHERE campaign_id=?", campaign);
        db.update("UPDATE test_email_jobs SET send_not_before=now()-interval '1 minute' WHERE campaign_id=? AND recipient_employee_id=?",
                campaign, employee);
        em.clear();
    }

    private void startParent(long id) throws Exception {
        mvc.perform(post(BASE + id + "/send").header("Idempotency-Key", UUID.randomUUID()))
                .andExpect(status().isAccepted());
        em.flush();
        em.clear();
    }

    private void finishOriginal(long campaignId, long employeeId, String status) {
        db.update("""
                UPDATE test_email_jobs SET status=?, finished_at=now()
                WHERE campaign_id=? AND recipient_employee_id=?
                """, status, campaignId, employeeId);
    }

    private long createReminder(long parentId, UUID key, String audience) throws Exception {
        var result = mvc.perform(post(BASE + parentId + "/reminders").header("Idempotency-Key", key)
                        .contentType("application/json").content(reminderBody(audience)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.audience").value(audience == null ? "ALL" : audience))
                .andReturn();
        em.flush();
        em.clear();
        return json.readTree(result.getResponse().getContentAsByteArray()).get("campaignId").asLong();
    }

    private String reminderBody(String audience) {
        var body = new java.util.HashMap<String, Object>();
        body.put("name", "Reminder");
        body.put("subject", "Remember");
        body.put("htmlBody", "<p>Message</p>");
        body.put("scheduledAt", day.atTime(12, 0).atZone(MSK).toInstant());
        if (audience != null) {
            body.put("audience", audience);
        }
        return json.writeValueAsString(body);
    }

    private void makeReminderDue(long id) {
        db.update("UPDATE campaign_dispatches SET scheduled_at=now()-interval '1 minute' WHERE campaign_id=?", id);
        db.update("UPDATE test_email_jobs SET send_not_before=now()-interval '1 minute' WHERE campaign_id=?", id);
        em.clear();
    }

    private List<String> jobStatuses(long campaignId) {
        return db.queryForList("""
                SELECT status FROM test_email_jobs WHERE campaign_id=? ORDER BY recipient_employee_id
                """, String.class, campaignId);
    }
}
