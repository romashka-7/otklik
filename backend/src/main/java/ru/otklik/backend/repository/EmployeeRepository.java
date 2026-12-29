package ru.otklik.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.otklik.backend.model.Employee;
import ru.otklik.backend.repository.sql.RecipientDirectorySql;
import ru.otklik.backend.repository.sql.RecipientPreviewSql;

import java.util.List;

public interface EmployeeRepository extends JpaRepository<Employee, Long> {

    @Query(value = """
            SELECT DISTINCT ON (ed.employee_id)
                   ed.employee_id AS "employeeId", d.name AS "departmentName"
            FROM employee_departments ed
            JOIN departments d ON d.id = ed.department_id
            WHERE ed.employee_id IN (:employeeIds)
            ORDER BY ed.employee_id, ed.is_primary DESC, ed.department_id
            """, nativeQuery = true)
    List<PersonalizationDepartment> findPersonalizationDepartments(@Param("employeeIds") List<Long> employeeIds);

    interface PersonalizationDepartment {
        Long getEmployeeId();
        String getDepartmentName();
    }

    @Query(
            value = RecipientDirectorySql.EMPLOYEE_ITEMS,
            nativeQuery = true
    )
    List<EmployeeDirectoryRow> findDirectoryEmployees(
            @Param("projectId") Long projectId,
            @Param("departmentId") Long departmentId,
            @Param("includeChildren") boolean includeChildren,
            @Param("q") String q,
            @Param("city") String city,
            @Param("gender") String gender,
            @Param("emailPattern") String emailPattern,
            @Param("limit") int limit,
            @Param("offset") long offset
    );

    @Query(
            value = RecipientDirectorySql.EMPLOYEE_COUNT,
            nativeQuery = true
    )
    long countDirectoryEmployees(
            @Param("projectId") Long projectId,
            @Param("departmentId") Long departmentId,
            @Param("includeChildren") boolean includeChildren,
            @Param("q") String q,
            @Param("city") String city,
            @Param("gender") String gender,
            @Param("emailPattern") String emailPattern
    );

    @Query(
            value = RecipientDirectorySql.CITY_ITEMS,
            nativeQuery = true
    )
    List<CityDirectoryRow> findDirectoryCities(
            @Param("projectId") Long projectId,
            @Param("q") String q,
            @Param("emailPattern") String emailPattern,
            @Param("limit") int limit,
            @Param("offset") long offset
    );

    @Query(
            value = RecipientDirectorySql.CITY_COUNT,
            nativeQuery = true
    )
    long countDirectoryCities(
            @Param("projectId") Long projectId,
            @Param("q") String q,
            @Param("emailPattern") String emailPattern
    );

    interface AvailableEmployeeEmail {
        String getEmail();
        Long getEmployeeId();
    }

    @Query(value = """
            SELECT lower(e.email) AS "email", min(e.id) AS "employeeId"
            FROM employees e
            JOIN projects p ON p.id = :projectId
            WHERE lower(e.email) IN (
                SELECT value FROM jsonb_array_elements_text(CAST(:emailsJson AS jsonb))
            )
            GROUP BY lower(e.email)
            HAVING count(*) = 1 AND bool_and(
                NOT e.is_dismissed AND NOT e.is_masked AND (
                    NOT p.is_restricted OR EXISTS (
                        SELECT 1
                        FROM employee_departments ed
                        JOIN project_restrictions pr ON pr.department_id = ed.department_id
                        WHERE ed.employee_id = e.id AND pr.project_id = p.id
                    )
                )
            )
            """, nativeQuery = true)
    List<AvailableEmployeeEmail> findAvailableEmployeeEmails(@Param("projectId") Long projectId,
                                                             @Param("emailsJson") String emailsJson);

    @Query(
            value = RecipientPreviewSql.CANDIDATES,
            nativeQuery = true
    )
    List<RecipientCandidateRow> findRecipientCandidates(
            @Param("projectId") Long projectId,
            @Param("employeeIdsJson") String employeeIdsJson,
            @Param("departmentIdsJson") String departmentIdsJson,
            @Param("includeChildren") boolean includeChildren,
            @Param("city") String city,
            @Param("gender") String gender,
            @Param("emailPattern") String emailPattern
    );
}
