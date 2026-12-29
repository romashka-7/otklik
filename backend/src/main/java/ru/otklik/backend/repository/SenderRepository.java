package ru.otklik.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.otklik.backend.model.Sender;

import java.util.List;
import java.util.Optional;

public interface SenderRepository extends JpaRepository<Sender, Long> {
    List<Sender> findByProject_IdOrderByIdAsc(Long projectId);

    Optional<Sender> findByProject_IdAndEmail(Long projectId, String email);

    @Modifying
    @Query(value = """
            INSERT INTO senders(project_id, email, display_name)
            VALUES (:projectId, :email, :displayName)
            ON CONFLICT (project_id, email) DO NOTHING
            """, nativeQuery = true)
    int insertIfAbsent(@Param("projectId") Long projectId, @Param("email") String email,
                       @Param("displayName") String displayName);
}