package ru.otklik.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.otklik.backend.model.MailingGroup;
import ru.otklik.backend.repository.sql.MailingGroupSql;

import java.util.List;

public interface MailingGroupRepository extends JpaRepository<MailingGroup, Long> {

    @Modifying
    @Query(value = """
            INSERT INTO mailing_group_members(group_id, employee_id, child_group_id)
            SELECT :groupId, CAST(target AS bigint), NULL
            FROM jsonb_array_elements_text(CAST(:employeeIds AS jsonb)) items(target)
            UNION ALL
            SELECT :groupId, NULL, CAST(target AS bigint)
            FROM jsonb_array_elements_text(CAST(:groupIds AS jsonb)) items(target)
            """, nativeQuery = true)
    void insertMembers(@Param("groupId") Long groupId,
                       @Param("employeeIds") String employeeIds,
                       @Param("groupIds") String groupIds);

    @Modifying
    @Query(value = """
            UPDATE mailing_groups
            SET deleted_at = statement_timestamp(), updated_at = statement_timestamp()
            WHERE id = :groupId AND project_id = :projectId AND deleted_at IS NULL
            """, nativeQuery = true)
    int softDelete(@Param("projectId") Long projectId, @Param("groupId") Long groupId);

    @Query(value = MailingGroupSql.ITEMS, nativeQuery = true)
    List<MailingGroup> findAvailableGroups(
            @Param("projectId") Long projectId,
            @Param("q") String q,
            @Param("limit") int limit,
            @Param("offset") long offset
    );

    @Query(value = MailingGroupSql.COUNT, nativeQuery = true)
    long countAvailableGroups(
            @Param("projectId") Long projectId,
            @Param("q") String q
    );

    @Query(value = MailingGroupSql.COUNT_SELECTED, nativeQuery = true)
    long countSelectedAvailableGroups(
            @Param("projectId") Long projectId,
            @Param("groupIdsJson") String groupIdsJson,
            @Param("q") String q
    );

    @Query(value = MailingGroupSql.MEMBER_IDS, nativeQuery = true)
    List<Long> findSelectedGroupEmployeeIds(
            @Param("projectId") Long projectId,
            @Param("groupIdsJson") String groupIdsJson,
            @Param("q") String q
    );
}