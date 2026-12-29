package ru.otklik.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.otklik.backend.model.AppUser;
import java.util.Optional;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {
    Optional<AppUser> findByLogin(String login);

    @Query(value = """
            SELECT * FROM app_users
            WHERE id = :id AND is_active = true
            FOR NO KEY UPDATE
            """, nativeQuery = true)
    Optional<AppUser> findActiveForTestEmailUpdate(@Param("id") Long id);
}
