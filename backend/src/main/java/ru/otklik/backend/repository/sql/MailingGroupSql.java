package ru.otklik.backend.repository.sql;

public final class MailingGroupSql {

    private MailingGroupSql() {
    }

    private static final String AVAILABLE_GROUPS = """
            WITH RECURSIVE visible_groups AS (
                SELECT *
                FROM mailing_groups
                WHERE deleted_at IS NULL AND (project_id IS NULL OR project_id = :projectId)
            ),
            group_tree(root_id, group_id) AS (
                SELECT id, id
                FROM visible_groups

                UNION

                SELECT tree.root_id, member.child_group_id
                FROM group_tree tree
                JOIN mailing_group_members member
                  ON member.group_id = tree.group_id
                WHERE member.child_group_id IS NOT NULL
            ),
            available_groups AS (
                SELECT g.*
                FROM visible_groups g
                JOIN projects p ON p.id = :projectId
                WHERE (
                    :q = ''
                    OR strpos(lower(g.name), lower(:q)) > 0
                )
                AND NOT EXISTS (
                    SELECT 1
                    FROM group_tree tree
                    LEFT JOIN visible_groups descendant ON descendant.id = tree.group_id
                    WHERE tree.root_id = g.id AND descendant.id IS NULL
                )
                AND (
                    p.is_restricted = false
                    OR NOT EXISTS (
                        SELECT 1
                        FROM group_tree tree
                        JOIN mailing_group_members member
                          ON member.group_id = tree.group_id
                        WHERE tree.root_id = g.id
                          AND member.employee_id IS NOT NULL
                          AND NOT EXISTS (
                              SELECT 1
                              FROM employee_departments ed
                              JOIN project_restrictions pr
                                ON pr.department_id = ed.department_id
                               AND pr.project_id = p.id
                              WHERE ed.employee_id = member.employee_id
                          )
                    )
                )
            )
            """;

    public static final String ITEMS = AVAILABLE_GROUPS + """
            SELECT *
            FROM available_groups
            ORDER BY id
            LIMIT :limit
            OFFSET :offset
            """;

    public static final String COUNT = AVAILABLE_GROUPS + """
            SELECT count(*)
            FROM available_groups
            """;

    public static final String COUNT_SELECTED = AVAILABLE_GROUPS + """
        SELECT count(*)
        FROM available_groups
        WHERE id IN (
            SELECT CAST(value AS bigint)
            FROM jsonb_array_elements_text(
                CAST(:groupIdsJson AS jsonb)
            )
        )
        """;

    public static final String MEMBER_IDS = AVAILABLE_GROUPS + """
        SELECT DISTINCT member.employee_id
        FROM available_groups selected
        JOIN group_tree tree
          ON tree.root_id = selected.id
        JOIN mailing_group_members member
          ON member.group_id = tree.group_id
        WHERE selected.id IN (
            SELECT CAST(value AS bigint)
            FROM jsonb_array_elements_text(
                CAST(:groupIdsJson AS jsonb)
            )
        )
          AND member.employee_id IS NOT NULL
        ORDER BY member.employee_id
        """;
}