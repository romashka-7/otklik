package ru.otklik.backend.service;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.CampaignRecipientsResponse;
import ru.otklik.backend.dto.RecipientSelection;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.Campaign;
import ru.otklik.backend.repository.CampaignRepository;
import tools.jackson.databind.ObjectMapper;

import java.util.stream.Collectors;

@Service
public class CampaignRecipientsService {

    private final CampaignRepository campaignRepository;
    private final ProjectAccessService projectAccessService;
    private final ObjectMapper objectMapper;
    private final Validator validator;
    private final RecipientCalculationService calculation;

    public CampaignRecipientsService(CampaignRepository campaignRepository, ProjectAccessService projectAccessService,
                                     ObjectMapper objectMapper, Validator validator,
                                     RecipientCalculationService calculation
    ) {
        this.campaignRepository = campaignRepository;
        this.projectAccessService = projectAccessService;
        this.objectMapper = objectMapper;
        this.validator = validator;
        this.calculation = calculation;
    }

    @Transactional(readOnly = true)
    public CampaignRecipientsResponse get(Long campaignId) {
        requirePositiveCampaignId(campaignId);

        Campaign campaign = campaignRepository.findById(campaignId)
                .orElseThrow(this::campaignNotFound);

        projectAccessService.requireAccess(campaign.getProject().getId());

        RecipientSelection selection = readSelection(campaign.getRecipientFilterJson());

        return new CampaignRecipientsResponse(
                campaign.getId(),
                selection
        );
    }

    @Transactional
    public CampaignRecipientsResponse replace(
            Long campaignId,
            RecipientSelection selection
    ) {
        requirePositiveCampaignId(campaignId);

        Campaign campaign = campaignRepository
                .findByIdForUpdate(campaignId)
                .orElseThrow(this::campaignNotFound);

        projectAccessService.requireAccess(campaign.getProject().getId());

        if (!"DRAFT".equals(campaign.getStatus())) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_NOT_EDITABLE",
                    "Можно изменять получателей только у черновика"
            );
        }

        validateSelection(selection);
        calculation.requireMailGroupEmailsAllowed(campaign.getProject().getId(), selection);
        calculation.requireEmployeeEmailsAvailable(campaign.getProject().getId(), selection);

        String json = objectMapper.writeValueAsString(selection);

        campaign.replaceRecipientFilter(json);

        return new CampaignRecipientsResponse(
                campaign.getId(),
                selection
        );
    }

    private RecipientSelection readSelection(String json) {
        if (json == null) {
            return RecipientSelection.empty();
        }

        RecipientSelection selection;

        try {
            selection = objectMapper.readValue(
                    json,
                    RecipientSelection.class
            );
        } catch (RuntimeException exception) {
            throw invalidStoredSelection();
        }


         //корректный JSON еще не означает корректную структуру
         //например {} может прочитаться как объект с null полями

        if (selection == null
                || !validator.validate(selection).isEmpty()) {
            throw invalidStoredSelection();
        }

        return selection;
    }

    private void validateSelection(RecipientSelection selection) {
        if (selection == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Выбор получателей обязателен"
            );
        }

        var violations = validator.validate(selection);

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

    private void requirePositiveCampaignId(Long campaignId) {
        if (campaignId == null || campaignId <= 0) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_PARAMETER",
                    "campaignId должен быть положительным"
            );
        }
    }

    private ApiException campaignNotFound() {
        return new ApiException(
                HttpStatus.NOT_FOUND,
                "CAMPAIGN_NOT_FOUND",
                "Кампания не найдена"
        );
    }

    private ApiException invalidStoredSelection() {
        return new ApiException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Не удалось прочитать сохранённый выбор получателей"
        );
    }
}
