package ru.otklik.backend.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.CampaignReportItem;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.repository.CampaignReportRepository;
import ru.otklik.backend.repository.ProjectRepository;

import java.time.Instant;

@Service
@Transactional(readOnly = true)
public class CampaignReportService {
    private final CampaignReportRepository reports;
    private final ProjectRepository projects;
    private final ProjectAccessService access;

    public CampaignReportService(CampaignReportRepository reports, ProjectRepository projects,
                                 ProjectAccessService access) {
        this.reports = reports;
        this.projects = projects;
        this.access = access;
    }

    public Page<CampaignReportItem> report(Long projectId, Long campaignId, Instant from, Instant to, Pageable pageable) {
        if (projectId <= 0) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_PARAMETER",
                    "projectId должен быть положительным"
            );
        }
        if (campaignId != null && campaignId <= 0) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_PARAMETER",
                    "campaignId должен быть положительным");
        }
        if ((from == null) != (to == null) || (from != null && !from.isBefore(to))) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_PERIOD",
                    "Укажите from и to вместе. from должен быть раньше to"
            );
        }
        if (!projects.existsById(projectId)) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "PROJECT_NOT_FOUND",
                    "Проект не найден"
            );
        }
        access.requireAccess(projectId);

        return reports.report(projectId, campaignId, from, to, pageable)
                .map(row -> new CampaignReportItem(
                row.getCampaignId(), row.getName(), row.getStatus(), row.getFirstSentAt(), row.getReportAt(),
                row.getSentMessages(), row.getFailedMessages(), row.getCancelledMessages(), row.getUniqueOpenedMessages(),
                row.getUniqueClickedMessages()));
    }
}
