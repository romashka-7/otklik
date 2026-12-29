package ru.otklik.backend.service;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.RecipientPreviewRequest;
import ru.otklik.backend.dto.RecipientPreviewResponse;
import ru.otklik.backend.dto.RecipientRejectionSummary;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.Campaign;
import ru.otklik.backend.repository.CampaignRepository;

import java.time.Instant;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

@Service
public class RecipientPreviewService {
    private final RecipientPreviewSnapshotService snapshotService;
    private final CampaignRepository campaignRepository;
    private final ProjectAccessService projectAccessService;
    private final RecipientCalculationService calculationService;
    private final Validator validator;

    public RecipientPreviewService(
            CampaignRepository campaignRepository,
            ProjectAccessService projectAccessService,
            RecipientCalculationService calculationService,
            Validator validator,
            RecipientPreviewSnapshotService snapshotService
    ) {
        this.campaignRepository = campaignRepository;
        this.projectAccessService = projectAccessService;
        this.calculationService = calculationService;
        this.validator = validator;
        this.snapshotService = snapshotService;
    }

    @Transactional(isolation = Isolation.REPEATABLE_READ)
    public RecipientPreviewResponse preview(Long campaignId, RecipientPreviewRequest request) {
        requirePositiveCampaignId(campaignId);

        Campaign campaign = campaignRepository.findById(campaignId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "CAMPAIGN_NOT_FOUND",
                        "Кампания не найдена"
                ));

        Long projectId = campaign.getProject().getId();

        projectAccessService.requireAccess(projectId);

        if (!"DRAFT".equals(campaign.getStatus())) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_NOT_EDITABLE",
                    "Расчёт получателей доступен только для черновика"
            );
        }

        validateRequest(request);

        Instant calculatedAt = Instant.now();

        RecipientCalculationResult result = calculationService.calculate(
                        projectId,
                        request.toSelection()
                );

        var snapshot = snapshotService.save(
                campaign,
                calculatedAt,
                result
        );

        int sampleSize = request.effectiveSampleSize();

        var acceptedSample = result.accepted()
                .stream()
                .limit(sampleSize)
                .toList();

        var rejectedSample = result.rejected()
                .stream()
                .limit(sampleSize)
                .toList();

        Map<String, Long> countsByReason = new TreeMap<>();

        for (var rejected : result.rejected()) {
            countsByReason.merge(
                    rejected.code(),
                    1L,
                    Long::sum
            );
        }

        var rejectionSummary = countsByReason.entrySet()
                .stream()
                .map(entry -> new RecipientRejectionSummary(
                        entry.getKey(),
                        entry.getValue()
                ))
                .toList();

        return new RecipientPreviewResponse(
                snapshot.getId(),
                snapshot.getExpiresAt(),
                campaign.getId(),
                calculatedAt,
                result.candidateCount(),
                result.accepted().size(),
                result.rejected().size(),
                acceptedSample,
                rejectedSample,
                rejectionSummary,
                result.accepted().size() > acceptedSample.size(),
                result.rejected().size() > rejectedSample.size()
        );
    }

    private void requirePositiveCampaignId(Long campaignId) {
        if (campaignId == null || campaignId <= 0) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_PARAMETER",
                    "campaignId должен быть положительным"
            );
        }
    }

    private void validateRequest(RecipientPreviewRequest request) {
        if (request == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Запрос расчёта обязателен"
            );
        }

        var violations = validator.validate(request);

        if (violations.isEmpty()) {
            return;
        }

        String message = violations.stream()
                .map(ConstraintViolation::getMessage)
                .distinct()
                .sorted()
                .collect(Collectors.joining("; "));

        throw new ApiException(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                message
        );
    }
}