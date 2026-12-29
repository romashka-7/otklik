package ru.otklik.backend.service;

import com.fasterxml.jackson.annotation.JsonInclude;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.CampaignScheduleRequest;
import ru.otklik.backend.dto.RecipientAccepted;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.Campaign;
import ru.otklik.backend.model.CampaignActivitySchedule;
import ru.otklik.backend.model.CampaignDispatch;
import ru.otklik.backend.model.CampaignRecipientTimeZoneSchedule;
import ru.otklik.backend.model.Employee;
import ru.otklik.backend.model.Sendmode;
import ru.otklik.backend.model.Sender;
import ru.otklik.backend.model.TestEmailJob;
import ru.otklik.backend.repository.CampaignDispatchRepository;
import ru.otklik.backend.repository.CampaignRepository;
import ru.otklik.backend.repository.EmployeeRepository;
import ru.otklik.backend.repository.SenderRepository;
import ru.otklik.backend.repository.TestEmailJobRepository;
import ru.otklik.backend.tracking.OpenPixel;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class CampaignDispatchService {
    private final CampaignRepository campaigns;
    private final CampaignDispatchRepository dispatches;
    private final TestEmailJobRepository jobs;
    private final CampaignRecipientsService selections;
    private final RecipientCalculationService calculation;
    private final EmployeeRepository employees;
    private final SenderRepository senders;
    private final ProjectAccessService access;
    private final CurrentUserService currentUser;
    private final PersonalizationService personalization;
    private final CampaignActivityPlanner activityPlanner;

    public CampaignDispatchService(CampaignRepository campaigns, CampaignDispatchRepository dispatches,
                                   TestEmailJobRepository jobs, CampaignRecipientsService selections,
                                   RecipientCalculationService calculation, EmployeeRepository employees,
                                   SenderRepository senders, ProjectAccessService access,
                                   CurrentUserService currentUser, PersonalizationService personalization,
                                   CampaignActivityPlanner activityPlanner) {
        this.campaigns = campaigns;
        this.dispatches = dispatches;
        this.jobs = jobs;
        this.selections = selections;
        this.calculation = calculation;
        this.employees = employees;
        this.senders = senders;
        this.access = access;
        this.currentUser = currentUser;
        this.personalization = personalization;
        this.activityPlanner = activityPlanner;
    }

    @Transactional(isolation = Isolation.REPEATABLE_READ)
    public Launch launch(Long campaignId, UUID key, Instant requestedTime) {
        return launch(campaignId, key, new Schedule(requestedTime, null, null));
    }

    @Transactional(isolation = Isolation.REPEATABLE_READ)
    public Launch schedule(Long campaignId, UUID key, CampaignScheduleRequest request) {
        return launch(campaignId, key, parseSchedule(request));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public DispatchPreview preview(Long campaignId, CampaignScheduleRequest request) {
        if (campaignId == null || campaignId <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", "campaignId должен быть положительным");
        }
        Campaign campaign = campaigns.findById(campaignId).orElseThrow(() -> new ApiException(
                HttpStatus.NOT_FOUND, "CAMPAIGN_NOT_FOUND", "Кампания не найдена"));
        Long projectId = campaign.getProject().getId();
        access.requireAccess(projectId);
        if (!"DRAFT".equals(campaign.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "CAMPAIGN_NOT_EDITABLE",
                    "Предпросмотр доступен только для черновика");
        }

        boolean immediate = "IMMEDIATE".equals(request.mode());
        Schedule schedule;
        if (immediate) {
            if (request.scheduledAt() != null || request.sendDate() != null || request.timeZone() != null
                    || request.standardTime() != null || request.localTime() != null) {
                throw invalidScheduledAt("При отправке сразу время задавать не нужно");
            }
            schedule = new Schedule(null, null, null);
        } else {
            schedule = parseSchedule(request);
        }
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        requireFutureFixedTime(schedule.fixedTime(), now);
        var recipients = requireRecipients(projectId, campaignId);
        Instant plannedStartAt = now;
        List<DispatchWarning> warnings = List.of();
        if (immediate) {
            if (jobs.hasActiveCampaignEmailJobs(campaignId)) {
                warnings = List.of(new DispatchWarning("QUEUE_BUSY",
                        "Сейчас выполняется другая рассылка. Новая отправка может занять больше времени."));
            }
        } else {
            List<Instant> startTimes;
            if (schedule.perRecipient()) {
                requirePersonalSchedule(campaign.getSendmode() == Sendmode.COMMON,
                        recipients.stream().anyMatch(recipient -> recipient.employeeId() == null));
                startTimes = recipientScheduleTimes(schedule, loadEmployees(recipients), now)
                        .values().stream().distinct().sorted().toList();
            } else {
                startTimes = List.of(schedule.fixedTime());
            }
            plannedStartAt = startTimes.getFirst();
            var plannedMinutes = startTimes.stream().map(time -> time.truncatedTo(ChronoUnit.MINUTES))
                    .distinct().toList();
            if (jobs.hasScheduledEmailInMinutes(campaignId, plannedMinutes)) {
                warnings = List.of(new DispatchWarning("SCHEDULE_OVERLAP",
                        "На это время уже запланирована рассылка. Отправка может занять больше времени."));
            }
        }
        String priority = recipients.size() <= CampaignDispatch.HIGH_PRIORITY_RECIPIENT_LIMIT ? "HIGH" : "LOW";
        return new DispatchPreview(recipients.size(), priority, plannedStartAt, null, warnings);
    }

    private Schedule parseSchedule(CampaignScheduleRequest request) {
        if (request.mode() == null || "FIXED".equals(request.mode())) {
            if (request.scheduledAt() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Укажите время отправки");
            }
            if (request.sendDate() != null || request.timeZone() != null
                    || request.standardTime() != null || request.localTime() != null) {
                throw invalidScheduledAt("Укажите scheduledAt для отправки в заданное время");
            }
            return new Schedule(request.scheduledAt(), null, null);
        }
        if ("RECIPIENT_TZ".equals(request.mode())) {
            if (request.scheduledAt() != null || request.timeZone() != null || request.standardTime() != null) {
                throw invalidScheduledAt("Для отправки по местному времени укажите sendDate и localTime");
            }
            requireLocalDateAndTime(request.sendDate(), request.localTime(), "localTime");
            var recipientSchedule = new CampaignRecipientTimeZoneSchedule(request.sendDate(), request.localTime());
            return new Schedule(null, null, recipientSchedule);
        }
        if (!"ACTIVITY".equals(request.mode())) {
            throw unsupportedScheduleMode();
        }
        if (request.scheduledAt() != null || request.localTime() != null) {
            throw invalidScheduledAt("Для отправки по активности укажите sendDate, timeZone и standardTime");
        }
        requireLocalDateAndTime(request.sendDate(), request.standardTime(), "standardTime");
        var activity = new CampaignActivitySchedule(request.sendDate(),
                CampaignActivityPlanner.requireTimeZone(request.timeZone()).getId(), request.standardTime());
        return new Schedule(null, activity, null);
    }

    private void requireLocalDateAndTime(LocalDate date, LocalTime time, String field) {
        if (date == null || date.getYear() < 1 || date.getYear() > 9999
                || time == null || time.getSecond() != 0 || time.getNano() != 0) {
            throw invalidScheduledAt("Укажите sendDate в формате YYYY-MM-DD и " + field + " в формате HH:MM");
        }
    }

    private Launch launch(Long campaignId, UUID key, Schedule schedule) {
        Instant fixedTime = schedule.fixedTime();
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        boolean perRecipient = schedule.perRecipient();
        Campaign campaign = campaigns.findByIdForUpdate(campaignId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "CAMPAIGN_NOT_FOUND",
                        "Кампания не найдена"
                ));
        Long projectId = campaign.getProject().getId();
        access.requireAccessForLaunch(projectId);

        var previous = dispatches.findByCampaignId(campaignId);
        if (previous.isPresent() && previous.get().getIdempotencyKey().equals(key)) {
            var dispatch = previous.get();
            if (!Objects.equals(schedule.activity(), dispatch.getActivitySchedule())
                    || !Objects.equals(schedule.recipient(), dispatch.getRecipientSchedule())
                    || (!perRecipient && !Objects.equals(fixedTime, dispatch.getScheduledAt()))) {
                throw new ApiException(HttpStatus.CONFLICT, "IDEMPOTENCY_CONFLICT",
                        "Ключ уже использован для запуска с другим временем");
            }
            return accepted(dispatch);
        }
        requireFutureFixedTime(fixedTime, now);
        if (!"DRAFT".equals(campaign.getStatus())) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_NOT_EDITABLE",
                    "Запустить можно только черновик"
            );
        }
        boolean common = campaign.getSendmode() == Sendmode.COMMON;

        String subject = campaign.getSubject();
        if (subject == null || subject.isBlank()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "SUBJECT_REQUIRED",
                    "Заполните тему письма"
            );
        }
        if (subject.contains("\r") || subject.contains("\n")) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Тема содержит перенос строки"
            );
        }
        if (campaign.getSenderId() == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "SENDER_REQUIRED",
                    "Выберите отправителя"
            );
        }
        var sender = senders.findById(campaign.getSenderId())
                .orElseThrow(() -> new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "INVALID_SENDER",
                        "Отправитель не найден"
                ));

        if (!projectId.equals(sender.getProject().getId()) || (sender.getDisplayName() != null
                && (sender.getDisplayName().contains("\r") || sender.getDisplayName().contains("\n")))) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_SENDER",
                    "Недопустимый отправитель"
            );
        }
        TestSendService.requireMailbox(sender.getEmail(), "INVALID_SENDER");

        var recipients = requireRecipients(projectId, campaignId);
        for (var recipient : recipients) {
            TestSendService.requireMailbox(recipient.email(), "INVALID_RECIPIENT_EMAIL");
        }
        var byEmployee = recipients.stream()
                .collect(Collectors.partitioningBy(recipient -> recipient.employeeId() != null));
        var employeeRecipients = byEmployee.get(true);
        var mailGroups = byEmployee.get(false);
        if (perRecipient) {
            requirePersonalSchedule(common, !mailGroups.isEmpty());
        }
        String html = campaign.getHtmlBody();
        if (!mailGroups.isEmpty() && html != null && PersonalizationService.VARIABLE.matcher(html).find()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "MAIL_GROUP_PERSONALIZATION_UNSUPPORTED",
                    "Уберите персональные переменные из письма для почтовых групп"
            );
        }
        if (common || !mailGroups.isEmpty()) {
            personalization.commonHtml(html);
        }

        Map<Long, Employee> employeeById = common || employeeRecipients.isEmpty()
                ? Map.of() : loadEmployees(employeeRecipients);
        Map<Long, Instant> recipientTimes = recipientScheduleTimes(schedule, employeeById, now);
        Instant scheduledAt = perRecipient
                ? recipientTimes.values().stream().min(Instant::compareTo).orElseThrow() : fixedTime;
        var dispatch = dispatches.saveAndFlush(
                new CampaignDispatch(campaignId, key, recipients.size(), scheduledAt, schedule.activity(), schedule.recipient()));
        Long userId = currentUser.get().getId();

        if (!employeeRecipients.isEmpty()) {
            if (common) {
                jobs.save(TestEmailJob.forCommonDispatch(dispatch.getId(), userId, campaignId,
                        employeeRecipients.stream().map(RecipientAccepted::email).toList(), sender.getEmail(),
                        sender.getDisplayName(), subject, html, OpenPixel.newCode(), fixedTime));
            } else {
                enqueueIndividual(campaign, dispatch, sender, userId, employeeRecipients, employeeById,
                        fixedTime, recipientTimes);
            }
        }
        if (!mailGroups.isEmpty()) {
            jobs.saveAll(mailGroups.stream()
                    .map(group -> deliveryJob(campaign, dispatch, sender, userId, group, html, fixedTime))
                    .toList());
        }
        campaign.acceptDispatch(scheduledAt != null);
        return accepted(dispatch);
    }

    private List<RecipientAccepted> requireRecipients(Long projectId, Long campaignId) {
        var recipients = calculation.calculate(projectId, selections.get(campaignId).selection()).accepted();
        if (recipients.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "RECIPIENTS_REQUIRED", "Нет допустимых получателей");
        }
        return recipients;
    }

    private Map<Long, Employee> loadEmployees(List<RecipientAccepted> recipients) {
        return employees.findAllById(recipients.stream().map(RecipientAccepted::employeeId).toList())
                .stream().collect(Collectors.toMap(Employee::getId, Function.identity()));
    }

    private void requireFutureFixedTime(Instant fixedTime, Instant now) {
        if (fixedTime != null && !fixedTime.isAfter(now)) {
            throw invalidScheduledAt("Время отправки должно быть в будущем");
        }
    }

    private void requirePersonalSchedule(boolean common, boolean hasMailGroups) {
        if (common || hasMailGroups) {
            throw unsupportedScheduleMode();
        }
    }

    private Map<Long, Instant> recipientScheduleTimes(Schedule schedule,
                                                      Map<Long, Employee> employeeById, Instant now) {
        if (schedule.activity() != null) {
            return activityPlanner.plan(schedule.activity(), employeeById, now);
        }
        if (schedule.recipient() != null) {
            return planRecipientLocalTime(schedule.recipient(), employeeById, now);
        }
        return Map.of();
    }

    private record Schedule(Instant fixedTime, CampaignActivitySchedule activity,
                            CampaignRecipientTimeZoneSchedule recipient) {
        private Schedule {
            if (fixedTime != null) {
                fixedTime = fixedTime.truncatedTo(ChronoUnit.MICROS);
            }
        }

        boolean perRecipient() {
            return activity != null || recipient != null;
        }
    }

    public record DispatchWarning(String code, String message) {}

    public record DispatchPreview(int recipientCount, String priority, Instant plannedStartAt,
                                  Instant estimatedFinishAt, List<DispatchWarning> warnings) {}

    private Map<Long, Instant> planRecipientLocalTime(CampaignRecipientTimeZoneSchedule schedule,
                                                     Map<Long, Employee> employees, Instant now) {
        var localDateTime = schedule.sendDate().atTime(schedule.localTime());
        var result = new HashMap<Long, Instant>();
        for (var employee : employees.values()) {
            var zone = CampaignActivityPlanner.requireTimeZone(employee.getTimezone());
            var offsets = zone.getRules().getValidOffsets(localDateTime);
            if (offsets.isEmpty()) {
                throw invalidScheduledAt("В часовом поясе одного из получателей выбранное местное время не существует");
            }
            Instant sendAt = localDateTime.toInstant(offsets.getFirst());
            if (!sendAt.isAfter(now)) {
                throw invalidScheduledAt("Для одного из получателей выбранное местное время уже прошло");
            }
            result.put(employee.getId(), sendAt);
        }
        return result;
    }

    private void enqueueIndividual(Campaign campaign, CampaignDispatch dispatch, Sender sender,
                                   Long userId, List<RecipientAccepted> recipients, Map<Long, Employee> employeeById,
                                   Instant fixedTime, Map<Long, Instant> recipientTimes) {
        var htmlBody = campaign.getHtmlBody();
        Map<Long, String> departmentNames = personalization.usesDepartment(htmlBody)
                ? employees.findPersonalizationDepartments(List.copyOf(employeeById.keySet())).stream()
                        .collect(Collectors.toMap(EmployeeRepository.PersonalizationDepartment::getEmployeeId,
                                EmployeeRepository.PersonalizationDepartment::getDepartmentName))
                : Map.of();

        var deliveryJobs = recipients.stream()
                .map(recipient -> {
                    var employee = employeeById.get(recipient.employeeId());
                    String html = personalization.renderForEmployee(
                            htmlBody, employee, departmentNames.get(recipient.employeeId()));
                    Instant sendAt = recipientTimes.getOrDefault(recipient.employeeId(), fixedTime);
                    return deliveryJob(campaign, dispatch, sender, userId, recipient, html, sendAt);
                }).toList();

        jobs.saveAll(deliveryJobs);
    }

    private TestEmailJob deliveryJob(Campaign campaign, CampaignDispatch dispatch, Sender sender,
                                     Long userId, RecipientAccepted recipient, String html, Instant sendAt) {
        return TestEmailJob.forDispatch(
                dispatch.getId(), userId, campaign.getId(), recipient.email(), recipient.employeeId(),
                sender.getEmail(), sender.getDisplayName(), campaign.getSubject(), html, OpenPixel.newCode(), sendAt
        );
    }

    private ApiException invalidScheduledAt(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SCHEDULED_AT", message);
    }

    private ApiException unsupportedScheduleMode() {
        return new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_SCHEDULE_MODE",
                "Это расписание доступно только для индивидуальных писем сотрудникам");
    }

    @Transactional
    public Progress cancel(Long campaignId) {
        Campaign campaign = campaigns.findByIdForUpdate(campaignId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "CAMPAIGN_NOT_FOUND",
                        "Кампания не найдена"
                ));
        access.requireAccess(campaign.getProject().getId());

        var dispatch = dispatches.findByCampaignId(campaignId).orElseThrow(this::notCancellable);
        if (campaign.isCancellationRequested()) {
            return progress(dispatch, campaign);
        }
        return cancelActive(campaign, dispatch).orElseThrow(this::notCancellable);
    }

    Optional<Progress> cancelActive(Campaign campaign, CampaignDispatch dispatch) {
        if (campaign.isCancellationRequested()) {
            return Optional.empty();
        }
        int cancelled = jobs.cancelWaitingJobs(dispatch.getId());
        var counts = jobs.countDispatchJobs(dispatch.getId());
        if (cancelled == 0 && counts.getSending() == 0) {
            return Optional.empty();
        }
        campaign.requestCancellation();
        return Optional.of(progress(dispatch, campaign, counts));
    }

    private ApiException notCancellable() {
        return new ApiException(
                HttpStatus.CONFLICT,
                "CAMPAIGN_NOT_CANCELLABLE",
                "Можно отменить запланированную или активную рассылку"
        );
    }

    @Transactional(readOnly = true)
    public Progress progress(UUID id) {
        var dispatch = dispatches.findById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "DISPATCH_NOT_FOUND",
                        "Запуск не найден")
                );

        var campaign = campaigns.findById(dispatch.getCampaignId()).orElseThrow(() ->
                new ApiException(
                        HttpStatus.NOT_FOUND,
                        "DISPATCH_NOT_FOUND",
                        "Запуск не найден"
                ));
        access.requireAccess(campaign.getProject().getId());

        return progress(dispatch, campaign);
    }

    Progress progress(CampaignDispatch dispatch, Campaign campaign) {
        return progress(dispatch, campaign, jobs.countDispatchJobs(dispatch.getId()));
    }

    private Progress progress(CampaignDispatch dispatch, Campaign campaign,
                              TestEmailJobRepository.DispatchCounts counts) {
        String status = "COMPLETED";
        if (campaign.isCancellationRequested()) {
            if (counts.getSending() > 0) {
                status = "CANCELLING";
            } else if (counts.getSent() + counts.getSkipped() < counts.getTotal()) {
                status = counts.getSent() > 0 ? "PARTIALLY_CANCELLED" : "CANCELLED";
            }
        } else if (counts.getScheduled() == counts.getTotal() && counts.getTotal() > 0) {
            status = "SCHEDULED";
        } else if (counts.getQueued() == counts.getTotal()) {
            status = "QUEUED";
        } else if (counts.getScheduled() > 0 || counts.getQueued() > 0 || counts.getSending() > 0) {
            status = "SENDING";
        }

        return new Progress(
                dispatch.getId(),
                dispatch.getCampaignId(),
                status,
                counts.getTotal(),
                dispatch.getScheduledAt(),
                counts.getScheduled(),
                counts.getQueued(),
                counts.getSending(),
                counts.getSent(),
                counts.getFailed(),
                counts.getUnknown(),
                counts.getCancelled(),
                counts.getSkipped(),
                scheduleMode(dispatch)
        );
    }

    private Launch accepted(CampaignDispatch dispatch) {
        return new Launch(
                dispatch.getId(),
                dispatch.getCampaignId(),
                dispatch.getScheduledAt() == null ? "QUEUED" : "SCHEDULED",
                dispatch.getRecipientCount(),
                dispatch.getScheduledAt(),
                scheduleMode(dispatch)
        );
    }

    private String scheduleMode(CampaignDispatch dispatch) {
        if (dispatch.getRecipientSchedule() != null) {
            return "RECIPIENT_TZ";
        }
        return dispatch.getActivitySchedule() == null ? null : "ACTIVITY";
    }

    public record Launch(
            UUID dispatchId,
            Long campaignId,
            String status,
            int recipientCount,
            @JsonInclude(JsonInclude.Include.NON_NULL) Instant scheduledAt,
            @JsonInclude(JsonInclude.Include.NON_NULL) String scheduleMode) {}

    public record Progress(
            UUID dispatchId,
            Long campaignId,
            String status,
            int total,
            @JsonInclude(JsonInclude.Include.NON_NULL) Instant scheduledAt,
            @JsonInclude(JsonInclude.Include.NON_DEFAULT) int scheduled,
            int queued,
            int sending,
            int sent,
            int failed,
            int unknown,
            int cancelled,
            @JsonInclude(JsonInclude.Include.NON_DEFAULT) int skipped,
            @JsonInclude(JsonInclude.Include.NON_NULL) String scheduleMode) {}
}
