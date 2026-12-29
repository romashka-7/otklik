package ru.otklik.backend.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.otklik.backend.model.Project;

import java.util.Optional;

public interface ProjectRepository extends JpaRepository<Project, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Project p WHERE p.id = :projectId")
    Optional<Project> findByIdForUpdate(@Param("projectId") Long projectId);

    @Query(value = """
            SELECT EXISTS (
                SELECT 1
                FROM campaigns c
                JOIN test_email_jobs j ON j.campaign_id = c.id
                WHERE c.project_id = :projectId
                  AND j.status IN ('SCHEDULED', 'QUEUED', 'SENDING')
            )
            """, nativeQuery = true)
    boolean hasActiveEmailJobs(@Param("projectId") Long projectId);

    @Query(value = """
            SELECT is_restricted FROM projects WHERE id = :projectId
            """, nativeQuery = true)
    boolean isRestricted(@Param("projectId") Long projectId);

    Page<Project> findByMembers_Id(Long userId, Pageable pageable);
    boolean existsByIdAndMembers_Id(Long projectId, Long userId);
}