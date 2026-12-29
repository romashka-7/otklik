package ru.otklik.backend.repository.sql;

public final class RecipientPreviewSql {

    private RecipientPreviewSql() {
    }

    public static final String CANDIDATES = """
            WITH RECURSIVE

            requested_employees(id) AS (
                SELECT CAST(value AS bigint)
                FROM jsonb_array_elements_text(
                    CAST(:employeeIdsJson AS jsonb)
                )
            ),

            requested_departments(id) AS (
                SELECT CAST(value AS bigint)
                FROM jsonb_array_elements_text(
                    CAST(:departmentIdsJson AS jsonb)
                )
            ),

            available_departments AS (
                SELECT d.id
                FROM departments d
                JOIN projects p ON p.id = :projectId
                WHERE p.is_restricted = false
                   OR EXISTS (
                       SELECT 1
                       FROM project_restrictions pr
                       WHERE pr.project_id = p.id
                         AND pr.department_id = d.id
                   )
            ),

            selected_departments(id) AS (
                SELECT d.id
                FROM departments d
                JOIN requested_departments rd ON rd.id = d.id
                JOIN available_departments ad ON ad.id = d.id

                UNION

                SELECT child.id
                FROM departments child
                JOIN selected_departments parent
                  ON child.parent_id = parent.id
                WHERE CAST(:includeChildren AS boolean)
            ),

            candidate_ids(id) AS (
                SELECT id
                FROM requested_employees

                UNION

                SELECT ed.employee_id
                FROM employee_departments ed
                JOIN selected_departments sd
                  ON sd.id = ed.department_id
                JOIN available_departments ad
                  ON ad.id = ed.department_id
            ),

            accessible_employees AS (
                SELECT e.*
                FROM employees e
                JOIN projects p ON p.id = :projectId
                WHERE p.is_restricted = false
                   OR EXISTS (
                       SELECT 1
                       FROM employee_departments ed
                       JOIN available_departments ad
                         ON ad.id = ed.department_id
                       WHERE ed.employee_id = e.id
                   )
            )

            SELECT
                c.id AS "employeeId",

                (e.id IS NOT NULL) AS "available",

                coalesce(e.is_masked, false) AS "masked",

                coalesce(e.is_dismissed, false) AS "dismissed",

                coalesce(
                    :city = ''
                    OR lower(btrim(e.city)) = lower(:city),
                    false
                ) AS "cityMatches",
                coalesce(CAST(:gender AS varchar) IS NULL OR e.gender = :gender, false) AS "genderMatches",

                coalesce(
                    e.email IS NOT NULL
                    AND length(e.email) <= 254
                    AND length(split_part(e.email, '@', 1)) <= 64
                    AND e.email !~ '[[:space:][:cntrl:]]'
                    AND e.email ~ :emailPattern,
                    false
                ) AS "emailValid",

                CASE
                    WHEN e.id IS NOT NULL AND e.is_masked = false
                    THEN concat_ws(
                        ' ',
                        nullif(btrim(e.last_name), ''),
                        nullif(btrim(e.first_name), ''),
                        nullif(btrim(e.middle_name), '')
                    )
                    ELSE NULL
                END AS "fullName",

                CASE
                    WHEN e.id IS NOT NULL AND e.is_masked = false
                    THEN e.email
                    ELSE NULL
                END AS "email"

            FROM candidate_ids c
            LEFT JOIN accessible_employees e ON e.id = c.id
            ORDER BY c.id ASC
            """;
}
