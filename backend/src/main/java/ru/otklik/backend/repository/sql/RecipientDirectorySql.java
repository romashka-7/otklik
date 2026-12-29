package ru.otklik.backend.repository.sql;

public final class RecipientDirectorySql {

    private RecipientDirectorySql() {}

    private static final String AVAILABLE_DEPARTMENTS = """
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
                )
            """;

    private static final String EMAIL_PATTERN =
            "^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+"
                    + "([.][A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*"
                    + "@"
                    + "[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?"
                    + "([.][A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$";

    private static final String ELIGIBLE_EMPLOYEES = """
            eligible_employees AS (
                SELECT
                    e.id,
                    concat_ws(
                        ' ',
                        nullif(btrim(e.last_name), ''),
                        nullif(btrim(e.first_name), ''),
                        nullif(btrim(e.middle_name), '')
                    ) AS full_name,
                    e.email,
                    e.gender,
                    nullif(btrim(e.city), '') AS city
                FROM employees e
                JOIN projects p ON p.id = :projectId
                WHERE e.is_dismissed = false
                  AND e.is_masked = false
                  AND e.email IS NOT NULL
                  AND length(e.email) <= 254
                  AND length(split_part(e.email, '@', 1)) <= 64
                  AND e.email !~ '[[:space:][:cntrl:]]'
                  AND e.email ~ :emailPattern
                  AND (
                      p.is_restricted = false
                      OR EXISTS (
                          SELECT 1
                          FROM employee_departments ed
                          JOIN available_departments ad
                            ON ad.id = ed.department_id
                          WHERE ed.employee_id = e.id
                      )
                  )
            )
            """;

    private static final String EMPLOYEE_CTE =
            "WITH RECURSIVE "
                    + AVAILABLE_DEPARTMENTS
                    + """
            ,
            selected_departments(id) AS (
                SELECT d.id
                FROM departments d
                WHERE d.id = CAST(:departmentId AS bigint)

                UNION

                SELECT child.id
                FROM departments child
                JOIN selected_departments parent
                  ON child.parent_id = parent.id
                WHERE CAST(:includeChildren AS boolean)
            ),
            """
                    + ELIGIBLE_EMPLOYEES
                    + """
            ,
            filtered_employees AS (
                SELECT e.*
                FROM eligible_employees e
                WHERE (
                    :q = ''
                    OR strpos(lower(e.full_name), lower(:q)) > 0
                    OR strpos(lower(e.email), lower(:q)) > 0
                )
                AND (
                    :city = ''
                    OR lower(e.city) = lower(:city)
                )
                AND (CAST(:gender AS varchar) IS NULL OR e.gender = :gender)
                AND (
                    CAST(:departmentId AS bigint) IS NULL
                    OR EXISTS (
                        SELECT 1
                        FROM employee_departments ed
                        JOIN available_departments ad
                          ON ad.id = ed.department_id
                        JOIN selected_departments sd
                          ON sd.id = ed.department_id
                        WHERE ed.employee_id = e.id
                    )
                )
            )
            """;

    public static final String EMPLOYEE_ITEMS = EMPLOYEE_CTE + """
            SELECT
                e.id AS "id",
                e.full_name AS "fullName",
                e.email AS "email",
                (
                    SELECT ed.department_id
                    FROM employee_departments ed
                    JOIN available_departments ad
                      ON ad.id = ed.department_id
                    WHERE ed.employee_id = e.id
                      AND (
                          CAST(:departmentId AS bigint) IS NULL
                          OR ed.department_id IN (
                              SELECT id
                              FROM selected_departments
                          )
                      )
                    ORDER BY ed.is_primary DESC, ed.department_id ASC
                    LIMIT 1
                ) AS "departmentId",
                e.city AS "city"
            FROM filtered_employees e
            ORDER BY e.id ASC
            LIMIT :limit
            OFFSET :offset
            """;

    public static final String EMPLOYEE_COUNT = EMPLOYEE_CTE + """
            SELECT count(*)
            FROM filtered_employees
            """;


    private static final String CITY_CTE =
            "WITH "
                    + AVAILABLE_DEPARTMENTS
                    + ", "
                    + ELIGIBLE_EMPLOYEES
                    + """
            ,
            normalized_cities AS (
                SELECT
                    lower(e.city) AS normalized,
                    min(e.city COLLATE "C") AS label
                FROM eligible_employees e
                WHERE e.city IS NOT NULL
                GROUP BY lower(e.city)
            ),
            filtered_cities AS (
                SELECT normalized, label
                FROM normalized_cities
                WHERE :q = ''
                   OR strpos(normalized, lower(:q)) > 0
            )
            """;

    public static final String CITY_ITEMS = CITY_CTE + """
            SELECT
                label AS "value",
                label AS "label"
            FROM filtered_cities
            ORDER BY normalized COLLATE "C"
            LIMIT :limit
            OFFSET :offset
            """;

    public static final String CITY_COUNT = CITY_CTE + """
            SELECT count(*)
            FROM filtered_cities
            """;

    public static String emailPattern() {
        return EMAIL_PATTERN;
    }


}
