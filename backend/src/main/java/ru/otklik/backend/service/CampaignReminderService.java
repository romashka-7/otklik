package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.CampaignReminderRequest;
import ru.otklik.backend.dto.RecipientSelection;
import ru.otklik.backend.dto.RecipientSelectionFilters;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.Campaign;
import ru.otklik.backend.model.CampaignDispatch;
import ru.otklik.backend.model.ReminderAudience;
import ru.otklik.backend.model.Sendmode;
import ru.otklik.backend.repository.CampaignDispatchRepository;
import ru.otklik.backend.repository.CampaignRepository;
import ru.otklik.backend.repository.TestEmailJobRepository;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class CampaignReminderService {
    private final CampaignRepository campaigns;
    private final CampaignDispatchRepository dispatches;
    private final CampaignDispatchService delivery;
    private final ProjectAccessService access;
    private final TestEmailJobRepository jobs;
    private final CampaignRecipientsService selections;

    public CampaignReminderService(CampaignRepository campaigns, CampaignDispatchRepository dispatches,
                                   CampaignDispatchService delivery, ProjectAccessService access,
                                   TestEmailJobRepository jobs, CampaignRecipientsService selections) {
        this.campaigns = campaigns;
        this.dispatches = dispatches;
        this.delivery = delivery;
        this.access = access;
        this.jobs = jobs;
        this.selections = selections;
    }

    @Transactional
    public Reminder create(Long parentId, UUID key, CampaignReminderRequest request) {
        Campaign parent = requireParent(campaigns.findByIdForUpdate(parentId).orElseThrow(this::notFound));
        Instant scheduledAt = request.scheduledAt().truncatedTo(ChronoUnit.MICROS);
        ReminderAudience audience = request.audience() == null ? ReminderAudience.ALL : request.audience();
        var existing = campaigns.findByParentCampaignIdAndReminderKey(parentId, key);
        if (existing.isPresent()) {
            Campaign reminder = existing.get();
            var dispatch = dispatches.findByCampaignId(reminder.getId()).orElseThrow();
            if (!request.name().equals(reminder.getName()) || !request.subject().equals(reminder.getSubject())
                    || !request.htmlBody().equals(reminder.getHtmlBody()) || !scheduledAt.equals(dispatch.getScheduledAt())
                    || audience != reminder.getReminderAudience()) {
                throw new ApiException(
                        HttpStatus.CONFLICT,
                        "IDEMPOTENCY_CONFLICT",
                        "Ключ уже использован для напоминания с другими данными"
                );
            }
            return response(reminder, dispatch.getId(), "SCHEDULED", dispatch.getScheduledAt());
        }

        if (campaigns.hasDeletedReminder(parentId, key)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "IDEMPOTENCY_CONFLICT",
                    "Ключ уже использован для удалённого напоминания"
            );
        }

        List<Long> recipientIds = List.of();
        if (audience == ReminderAudience.NOT_OPENED) {
            if (parent.getSendmode() != Sendmode.INDIVIDUAL || dispatches.findByCampaignId(parentId).isEmpty()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "REMINDER_AUDIENCE_UNSUPPORTED",
                        "Для условного напоминания сначала запустите индивидуальную рассылку");
            }
            recipientIds = jobs.findReminderSourceEmployeeIds(parentId);
        }

        Campaign reminder = campaigns.saveAndFlush(
                Campaign.reminderOf(parent, key, request.name(), request.subject(), request.htmlBody(), audience));
        if (audience == ReminderAudience.NOT_OPENED) {
            selections.replace(reminder.getId(), new RecipientSelection(recipientIds, List.of(), List.of(),
                    false, new RecipientSelectionFilters(null), List.of()));
        }
        var launch = delivery.launch(reminder.getId(), key, scheduledAt);
        return response(reminder, launch.dispatchId(), launch.status(), launch.scheduledAt());
    }

    @Transactional(readOnly = true)
    public List<Reminder> list(Long parentId) {
        requireParent(campaigns.findById(parentId).orElseThrow(this::notFound));
        var reminders = campaigns.findAllByParentCampaignId(parentId);
        var byCampaign = dispatchesFor(reminders);
        return reminders.stream()
                .map(reminder -> {
                    var dispatch = byCampaign.get(reminder.getId());
                    var progress = delivery.progress(dispatch, reminder);
                    return response(reminder, dispatch.getId(), progress.status(), dispatch.getScheduledAt());
                })
                .sorted(Comparator.comparing(Reminder::scheduledAt).thenComparing(Reminder::campaignId))
                .toList();
    }

    @Transactional
    public SeriesCancellation cancelSeries(Long parentId) {
        Campaign parent = requireParent(campaigns.findByIdForUpdate(parentId).orElseThrow(this::notFound));
        var series = new ArrayList<Campaign>();
        series.add(parent);
        series.addAll(campaigns.findRemindersForUpdate(parentId));

        var byCampaign = dispatchesFor(series);
        var affected = new ArrayList<CampaignDispatchService.Progress>();
        for (Campaign campaign : series) {
            CampaignDispatch dispatch = byCampaign.get(campaign.getId());
            if (dispatch != null) {
                delivery.cancelActive(campaign, dispatch).ifPresent(affected::add);
            }
        }
        return new SeriesCancellation(parentId, List.copyOf(affected));
    }

    private Map<Long, CampaignDispatch> dispatchesFor(List<Campaign> members) {
        if (members.isEmpty()) {
            return Map.of();
        }
        return dispatches.findAllByCampaignIdIn(members.stream()
                        .map(Campaign::getId)
                        .toList())
                .stream()
                .collect(Collectors.toMap(CampaignDispatch::getCampaignId, Function.identity()));
    }

    private Campaign requireParent(Campaign campaign) {
        access.requireAccess(campaign.getProject().getId());
        if (campaign.getParentCampaignId() != null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_SERIES_PARENT",
                    "Укажите ID основной кампании, а не напоминания"
            );
        }
        return campaign;
    }

    private ApiException notFound() {
        return new ApiException(
                HttpStatus.NOT_FOUND,
                "CAMPAIGN_NOT_FOUND",
                "Кампания не найдена"
        );
    }

    private Reminder response(Campaign reminder, UUID dispatchId, String status, Instant scheduledAt) {
        return new Reminder(reminder.getId(), reminder.getParentCampaignId(), dispatchId,
                reminder.getName(), reminder.getSubject(), status, scheduledAt, reminder.getReminderAudience());
    }

    public record Reminder(Long campaignId, Long parentCampaignId, UUID dispatchId,
                           String name, String subject, String status, Instant scheduledAt, ReminderAudience audience) {}

    public record SeriesCancellation(Long parentCampaignId, List<CampaignDispatchService.Progress> affectedDispatches) {}
}
