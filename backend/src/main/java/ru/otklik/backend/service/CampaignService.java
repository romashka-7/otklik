package ru.otklik.backend.service;


import jakarta.transaction.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import ru.otklik.backend.dto.CampaignResponse;
import ru.otklik.backend.dto.CreateCampaignRequest;
import ru.otklik.backend.dto.PageResponse;
import ru.otklik.backend.model.Campaign;
import ru.otklik.backend.model.Project;
import ru.otklik.backend.model.Sender;
import ru.otklik.backend.model.Sendmode;
import ru.otklik.backend.repository.CampaignRepository;
import ru.otklik.backend.repository.ProjectRepository;
import ru.otklik.backend.repository.SenderRepository;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.JsonNode;
import ru.otklik.backend.exception.ApiException;

import java.util.ArrayList;
import java.util.List;

@Service
public class CampaignService {
    private final ProjectAccessService projectAccessService;
    private final CampaignRepository repository;
    private final ProjectRepository projectRepository;
    private final ObjectMapper objectMapper;
    private final SenderRepository senderRepository;

    public CampaignService(CampaignRepository repository, ProjectRepository projectRepository, ObjectMapper objectMapper,
                           ProjectAccessService projectAccessService, SenderRepository senderRepository) {
        this.repository = repository;
        this.projectRepository = projectRepository;
        this.objectMapper = objectMapper;
        this.projectAccessService = projectAccessService;
        this.senderRepository = senderRepository;
    }

    public CampaignResponse getById(Long campaignId){
        return toResponse(repository.findById(campaignId).orElseThrow(this::campaignNotFound));
    }

    public CampaignResponse getByIdForUpdate(Long campaignId) {
        var campaign = repository.findByIdForUpdate(campaignId).orElseThrow(this::campaignNotFound);
        projectAccessService.requireAccessForLaunch(campaign.getProject().getId());
        return toResponse(campaign);
    }

    @Transactional
    public void delete(Long campaignId) {
        Campaign campaign = repository.findByIdForUpdate(campaignId).orElseThrow(this::campaignNotFound);
        projectAccessService.requireAccess(campaign.getProject().getId());
        if (repository.hasActiveEmailJobs(campaignId)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_HAS_ACTIVE_DISPATCH",
                    "Есть незавершённые отправки кампании или её напоминаний"
            );
        }
        campaign.markDeleted();
    }

    private ApiException campaignNotFound() {
        return new ApiException(
                HttpStatus.NOT_FOUND,
                "CAMPAIGN_NOT_FOUND",
                "Кампания не найдена"
        );
    }

    private CampaignResponse toResponse(Campaign campaign) {
        projectAccessService.requireAccess(campaign.getProject().getId());

        String savedEditorState = campaign.getEditorState();
        JsonNode editorState = null;
        if(savedEditorState != null) {
            editorState = objectMapper.readTree(savedEditorState);
        }

        CampaignResponse response = new CampaignResponse(
                campaign.getProject().getId(),
                campaign.getId(),
                campaign.getName(),
                campaign.getSubject(),
                campaign.getHtmlBody(),
                editorState,
                campaign.getSendmode(),
                campaign.getStatus(),
                campaign.getCreatedAt(),
                campaign.getUpdatedAt(),
                campaign.getSenderId()
        );

        return response;
    }

    public PageResponse<CampaignResponse> get(Long projectId, int page, int size) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "PROJECT_NOT_FOUND",
                        "Проект не найден"
                ));

        projectAccessService.requireAccess(projectId);

        PageRequest pageRequest = PageRequest.of(
                page,
                size,
                Sort.by(Sort.Order.desc("updatedAt"), Sort.Order.desc("id"))
        );

        Page<Campaign> campaigns = repository.findByProject_Id(projectId, pageRequest);

        List<CampaignResponse> campaignResponses = new ArrayList<>();

        for(Campaign campaign: campaigns.getContent()){
            String savedEditorState = campaign.getEditorState();
            JsonNode editorState = null;

            if(savedEditorState != null){
                editorState = objectMapper.readTree(savedEditorState);
            }

            CampaignResponse response = new CampaignResponse(
                    project.getId(),
                    campaign.getId(),
                    campaign.getName(),
                    campaign.getSubject(),
                    campaign.getHtmlBody(),
                    editorState,
                    campaign.getSendmode(),
                    campaign.getStatus(),
                    campaign.getCreatedAt(),
                    campaign.getUpdatedAt(),
                    campaign.getSenderId()
            );
            campaignResponses.add(response);
        }
        return new PageResponse<>(
                campaignResponses,
                campaigns.getNumber(),
                campaigns.getSize(),
                campaigns.getTotalElements()
        );
    }

    @Transactional
    public CampaignResponse create(Long projectId, CreateCampaignRequest request){
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ApiException(
                                HttpStatus.NOT_FOUND,
                                "PROJECT_NOT_FOUND",
                                "Проект не найден"
                        ));

        projectAccessService.requireAccess(projectId);

        String editorState = request.editorState() == null ? null: request.editorState().toString();

        Sendmode sendmode = request.sendMode() == null ? Sendmode.COMMON : request.sendMode();

        Campaign campaign = new Campaign(
                project,
                request.name(),
                request.subject(),
                request.htmlBody(),
                editorState,
                sendmode
        );

        campaign.assignSender(
                resolveSender(projectId, request.senderId())
        );

        Campaign saved = repository.save(campaign);


        return new CampaignResponse(
                saved.getProject().getId(),
                saved.getId(),
                saved.getName(),
                saved.getSubject(),
                saved.getHtmlBody(),
                request.editorState(),
                saved.getSendmode(),
                saved.getStatus(),
                saved.getCreatedAt(),
                saved.getUpdatedAt(),
                saved.getSenderId()
        );

    }


    @Transactional
    public CampaignResponse update(Long campaignId, CreateCampaignRequest request){
        Campaign campaign = repository.findByIdForUpdate(campaignId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "CAMPAIGN_NOT_FOUND",
                        "Кампания не найдена"
                ));

        projectAccessService.requireAccess(campaign.getProject().getId());

        if (!"DRAFT".equals(campaign.getStatus())) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_NOT_EDITABLE",
                    "Можно изменять только черновик"
            );
        }

        String editorState = request.editorState() == null ? null : request.editorState().toString();

        Sendmode sendmode = request.sendMode() == null ? Sendmode.COMMON : request.sendMode();

        Sender sender = resolveSender(
                campaign.getProject().getId(),
                request.senderId()
        );

        campaign.updateContent(
                request.name(),
                request.subject(),
                request.htmlBody(),
                editorState,
                sendmode
                );

        campaign.assignSender(sender);

        CampaignResponse response = new CampaignResponse(
                campaign.getProject().getId(),
                campaign.getId(),
                campaign.getName(),
                campaign.getSubject(),
                campaign.getHtmlBody(),
                request.editorState(),
                campaign.getSendmode(),
                campaign.getStatus(),
                campaign.getCreatedAt(),
                campaign.getUpdatedAt(),
                campaign.getSenderId()
        );

        return response;
    }

    private Sender resolveSender(Long projectId, Long senderId) {
        if (senderId == null) {
            return null;
        }

        Sender sender = senderRepository.findById(senderId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "SENDER_NOT_FOUND",
                        "Отправитель не найден"
                ));

        if (!projectId.equals(sender.getProject().getId())) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_SENDER",
                    "Отправитель принадлежит другому проекту"
            );
        }

        return sender;
    }
}
