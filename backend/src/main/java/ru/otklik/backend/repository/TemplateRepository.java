package ru.otklik.backend.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import ru.otklik.backend.dto.TemplateDto;
import ru.otklik.backend.model.Template;
import java.util.List;
import java.util.Optional;

public interface TemplateRepository extends JpaRepository<Template, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Template t where t.id = :id")
    Optional<Template> findForUpdate(@Param("id") Long id);

    @Query("""
            select new ru.otklik.backend.dto.TemplateDto$Summary(
                t.id, t.projectId, t.name, t.published, t.createdBy, t.createdAt, t.updatedAt)
            from Template t
            where exists (select p.id from Project p where p.id = t.projectId)
              and ((:own = true and t.projectId = :project)
                or (:external = true and t.projectId <> :project and t.published = true))
            order by t.id
            """)
    List<TemplateDto.Summary> list(@Param("project") Long project,
                                   @Param("own") boolean own,
                                   @Param("external") boolean external);
}
