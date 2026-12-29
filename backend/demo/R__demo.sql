-- Local Compose only. Flyway executes this after all schema migrations.
DO $demo$
DECLARE
    manager_id bigint;
    dept bigint;
    project bigint;
    sender bigint;
    audience jsonb;
    letter text := '<h2>Здравствуйте, {{фио}}!</h2>
      <p>В четверг в 12:00 пройдёт практикум по работе с корпоративным порталом.</p>
      <p>Покажем, где найти коллегу и как оставить заявку в поддержку.</p>
      <p><a href="https://example.org/">Открыть программу</a></p>';
BEGIN
    IF EXISTS (SELECT 1 FROM app_users) THEN
        RETURN;
    END IF;

    INSERT INTO employees(person_uid, first_name, last_name, email, city, timezone, gender)
    VALUES (gen_random_uuid(), 'Алексей', 'Орлов', 'manager@example.test', 'Москва', 'Europe/Moscow', 'M'),
           (gen_random_uuid(), 'Анна', 'Волкова', 'anna@example.test', 'Казань', 'Europe/Moscow', 'F'),
           (gen_random_uuid(), 'Михаил', 'Соколов', 'mikhail@example.test', 'Новосибирск', 'Asia/Novosibirsk', 'M');

    INSERT INTO app_users(login, password_hash, role, employee_id)
    SELECT 'demo', '{bcrypt}$2a$10$1wVGX00msPl1MGJ0MtxX/esPKGDRqRAVWfNJJZisnYbBS8cKu0QRK', 'MANAGER', id
    FROM employees WHERE email = 'manager@example.test'
    RETURNING id INTO manager_id;

    INSERT INTO departments(name, kind) VALUES ('Служба поддержки', 'DEPARTMENT') RETURNING id INTO dept;
    INSERT INTO employee_departments(employee_id, department_id, is_primary)
    SELECT id, dept, true FROM employees WHERE email IN ('anna@example.test', 'mikhail@example.test');

    SELECT jsonb_build_object('employeeIds', jsonb_agg(employee_id ORDER BY employee_id),
                              'departmentIds', '[]'::jsonb, 'groupIds', '[]'::jsonb,
                              'includeChildDepartments', false, 'filters', '{}'::jsonb)
    INTO audience FROM employee_departments WHERE department_id = dept;

    INSERT INTO projects(name, description, created_by)
    VALUES ('Обучение сотрудников', 'Приглашения на внутренние практикумы', manager_id)
    RETURNING id INTO project;

    INSERT INTO project_members(project_id, user_id) VALUES (project, manager_id);
    INSERT INTO senders(project_id, email, display_name)
    VALUES (project, 'training@example.test', 'Команда обучения') RETURNING id INTO sender;

    INSERT INTO templates(project_id, name, html_body, created_by)
    VALUES (project, 'Приглашение на практикум', letter, manager_id);

    INSERT INTO campaigns(project_id, name, subject, html_body, send_mode, status, sender_id,
                          created_by, created_at, updated_at, recipient_filter)
    VALUES (project, 'Знакомство с порталом', 'Приглашение на практикум', letter, 'INDIVIDUAL',
            'DRAFT', sender, manager_id, now(), now(), audience);
END
$demo$;
