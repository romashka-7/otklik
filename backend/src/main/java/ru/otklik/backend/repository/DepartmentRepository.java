package ru.otklik.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.otklik.backend.model.Department;

import java.util.List;

public interface DepartmentRepository extends JpaRepository<Department, Long> {
    @Query(value = """
            SELECT d.*
            FROM departments d
            JOIN projects p ON p.id = :projectId
            WHERE p.is_restricted = false
               OR EXISTS (
                   SELECT 1
                   FROM project_restrictions pr
                   WHERE pr.project_id = p.id
                     AND pr.department_id = d.id
               )
            ORDER BY d.id
            """, nativeQuery = true)
    List<Department> findAvailableByProject(@Param("projectId") Long projectId);


    @Query(value = """
            SELECT EXISTS(
                SELECT 1
                FROM departments d 
                JOIN projects p ON p.id = :projectId
                WHERE d.id = :departmentId
                    AND (
                        p.is_restricted = false
                        OR EXISTS (
                            SELECT 1
                            FROM project_restrictions pr
                            WHERE pr.project_id = p.id
                                AND pr.department_id = d.id
                        )
                    )
            )
            """, nativeQuery = true)
    boolean existsAvailableByProject(@Param("projectId") Long projectId, @Param("departmentId") Long departmentId);
}
