package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.TemplateDto.*;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.Template;
import ru.otklik.backend.repository.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class TemplateService {
    private final TemplateRepository templates;
    private final ProjectRepository projects;
    private final ProjectAccessService access;
    private final CurrentUserService users;
    private final ObjectMapper json;

    public TemplateService(TemplateRepository templates, ProjectRepository projects,
                           ProjectAccessService access, CurrentUserService users, ObjectMapper json) {
        this.templates = templates;
        this.projects = projects;
        this.access = access;
        this.users = users;
        this.json = json;
    }

    @Transactional
    public Full create(long project, Create body) {
        requireProject(project);
        var template = new Template(project, users.get().getId(), body.name(), body.htmlBody(),
                encode(body.editorState()), body.isPublic());
        return full(templates.save(template));
    }

    public List<Summary> list(long project, String scope) {
        requireProject(project);
        return switch (scope) {
            case "own" -> templates.list(project, true, false);
            case "public" -> templates.list(project, false, true);
            case "all" -> templates.list(project, true, true);
            default -> throw invalid("scope должен быть own, public или all");
        };
    }

    public Full get(long id) {
        positive(id);
        var template = templates.findById(id).orElseThrow(this::notFound);
        if (!projects.existsById(template.getProjectId())) {
            throw notFound();
        }
        if (!template.isPublished()) {
            access.requireAccess(template.getProjectId());
        }
        return full(template);
    }

    @Transactional
    public Full update(long id, Update body) {
        var template = editable(id);
        template.replaceContent(body.name(), body.htmlBody(), encode(body.editorState()));
        return full(template);
    }

    @Transactional
    public Full visibility(long id, Visibility body) {
        var template = editable(id);
        template.setPublished(body.isPublic());
        return full(template);
    }

    @Transactional
    public void delete(long id) {
        editable(id).markDeleted();
    }

    private Template editable(long id) {
        positive(id);
        var template = templates.findForUpdate(id).orElseThrow(this::notFound);
        try {
            access.requireAccess(template.getProjectId());
        } catch (ApiException e) {
            if (template.isPublished() && "PROJECT_ACCESS_DENIED".equals(e.getCode())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "TEMPLATE_NOT_EDITABLE",
                        "Изменять шаблон могут только пользователи с доступом к проекту-владельцу");
            }
            throw e;
        }
        return template;
    }

    private void requireProject(long project) {
        positive(project);
        if (!projects.existsById(project)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "PROJECT_NOT_FOUND", "Проект не найден");
        }
        access.requireAccess(project);
    }

    private void positive(long id) {
        if (id <= 0) throw invalid("ID должен быть положительным");
    }
    private ApiException invalid(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", message);
    }
    private ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "TEMPLATE_NOT_FOUND", "Шаблон не найден");
    }
    private String encode(JsonNode node) {
        return node == null || node.isNull() ? null : json.writeValueAsString(node);
    }
    private Full full(Template t) {
        var state = t.getEditorJson() == null ? null : json.readTree(t.getEditorJson());
        return new Full(t.getId(), t.getProjectId(), t.getName(), t.getHtmlBody(), state,
                t.isPublished(), t.getCreatedBy(), t.getCreatedAt(), t.getUpdatedAt());
    }
}
