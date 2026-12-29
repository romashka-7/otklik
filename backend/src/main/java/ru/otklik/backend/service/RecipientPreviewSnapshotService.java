package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.PaginationParams;
import ru.otklik.backend.dto.RecipientAccepted;
import ru.otklik.backend.dto.RecipientPreviewItemsResponse;
import ru.otklik.backend.dto.RecipientRejected;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.Campaign;
import ru.otklik.backend.model.RecipientPreview;
import ru.otklik.backend.model.RecipientPreviewItem;
import ru.otklik.backend.repository.CampaignRepository;
import ru.otklik.backend.repository.RecipientPreviewItemRepository;
import ru.otklik.backend.repository.RecipientPreviewRepository;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.UUID;

@Service
public class RecipientPreviewSnapshotService {

    private static final Duration PREVIEW_TTL = Duration.ofMinutes(30);

    private final RecipientPreviewRepository previewRepository;
    private final RecipientPreviewItemRepository itemRepository;
    private final CampaignRepository campaignRepository;
    private final CurrentUserService currentUserService;
    private final ProjectAccessService projectAccessService;

    public RecipientPreviewSnapshotService(
            RecipientPreviewRepository previewRepository,
            RecipientPreviewItemRepository itemRepository,
            CampaignRepository campaignRepository,
            CurrentUserService currentUserService,
            ProjectAccessService projectAccessService
    ) {
        this.previewRepository = previewRepository;
        this.itemRepository = itemRepository;
        this.campaignRepository = campaignRepository;
        this.currentUserService = currentUserService;
        this.projectAccessService = projectAccessService;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public RecipientPreview save(
            Campaign campaign,
            Instant calculatedAt,
            RecipientCalculationResult result
    ) {
        Long projectId = campaign.getProject().getId();

        projectAccessService.requireAccess(projectId);

        long revision = previewRepository.getCurrentAccessRevision();

        Instant expiresAt = Instant.now().plus(PREVIEW_TTL);

        RecipientPreview preview = previewRepository.saveAndFlush(
                new RecipientPreview(
                        campaign.getId(),
                        projectId,
                        currentUserService.get().getId(),
                        calculatedAt,
                        expiresAt,
                        revision,
                        result.accepted().size(),
                        result.rejected().size()
                )
        );

        var items = new ArrayList<RecipientPreviewItem>();

        for (var recipient : result.accepted()) {
            items.add(RecipientPreviewItem.accepted(
                    preview.getId(),
                    recipient
            ));
        }

        for (var recipient : result.rejected()) {
            items.add(RecipientPreviewItem.rejected(
                    preview.getId(),
                    recipient
            ));
        }

        itemRepository.saveAll(items);

        return preview;
    }

    @Transactional(
            readOnly = true,
            isolation = Isolation.REPEATABLE_READ
    )
    public RecipientPreviewItemsResponse<?> getItems(
            Long campaignId,
            UUID previewId,
            String kind,
            String page,
            String size
    ) {
        requirePositiveCampaignId(campaignId);

        if (previewId == null) {
            throw invalidParameter("previewId обязателен");
        }

        if (!"accepted".equals(kind) && !"rejected".equals(kind)) {
            throw invalidParameter(
                    "kind должен быть accepted или rejected"
            );
        }

        PaginationParams pagination = PaginationParams.parse(
                page,
                size
        );

        Campaign campaign = campaignRepository.findById(campaignId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "CAMPAIGN_NOT_FOUND",
                        "Кампания не найдена"
                ));

        Long projectId = campaign.getProject().getId();

        projectAccessService.requireAccess(projectId);

        Long ownerId = currentUserService.get().getId();

        RecipientPreview preview = previewRepository
                .findByIdAndCampaignIdAndOwnerId(
                        previewId,
                        campaignId,
                        ownerId
                )
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "RECIPIENT_PREVIEW_NOT_FOUND",
                        "Результат расчёта не найден"
                ));

        if (!Instant.now().isBefore(preview.getExpiresAt())) {
            throw new ApiException(
                    HttpStatus.GONE,
                    "RECIPIENT_PREVIEW_EXPIRED",
                    "Срок действия расчёта истёк. Выполните расчёт заново"
            );
        }

        long currentRevision =
                previewRepository.getCurrentAccessRevision();

        if (!projectId.equals(preview.getProjectId())
                || preview.getAccessRevision() != currentRevision) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "RECIPIENT_PREVIEW_STALE",
                    "Данные или права изменились. Выполните расчёт заново"
            );
        }

        long offset = (long) pagination.page() * pagination.size();

        var rows = itemRepository.findItems(
                previewId,
                kind,
                pagination.size(),
                offset
        );

        if ("accepted".equals(kind)) {
            var items = rows.stream()
                    .map(row -> new RecipientAccepted(
                            row.getEmployeeId(),
                            row.getFullName(),
                            row.getEmail()
                    ))
                    .toList();

            return new RecipientPreviewItemsResponse<>(
                    preview.getId(),
                    campaignId,
                    kind,
                    items,
                    pagination.page(),
                    pagination.size(),
                    preview.getAcceptedCount()
            );
        }

        var items = rows.stream()
                .map(row -> new RecipientRejected(
                        row.getEmployeeId(),
                        row.getRejectionCode(),
                        row.getRejectionMessage(),
                        row.getEmail()
                ))
                .toList();

        return new RecipientPreviewItemsResponse<>(
                preview.getId(),
                campaignId,
                kind,
                items,
                pagination.page(),
                pagination.size(),
                preview.getRejectedCount()
        );
    }

    private void requirePositiveCampaignId(Long campaignId) {
        if (campaignId == null || campaignId <= 0) {
            throw invalidParameter(
                    "campaignId должен быть положительным"
            );
        }
    }

    private ApiException invalidParameter(String message) {
        return new ApiException(
                HttpStatus.BAD_REQUEST,
                "INVALID_PARAMETER",
                message
        );
    }
}