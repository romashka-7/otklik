# Отклик API — единый контракт

Версия от 18.12.2026. Сверено с локальным репозиторием «Отклик»

В документе описаны 45 операций основного API и 7 операций сервиса tracking. Примеры используют синтетические данные. В конце зафиксированы следующие из ранее предложенных контрактов операции и параметры, реализация которых отсутствует.

## 0. Общие правила

Основной API локально доступен по `http://localhost:8080/api/v1`. Методы tracking находятся на отдельном сервисе, локально `http://localhost:8081`. Адреса стенда определяются конфигурацией развёртывания.

Для защищённых операций основного API:

```http
Authorization: Bearer <accessToken>
Content-Type: application/json
```

Для запросов без тела достаточно авторизации. При авторизации логин и пароль передаются в теле запроса. Интеграционные операции tracking используют отдельный служебный токен. Публичные пиксель и редирект доступны по коду.

ID проектов, кампаний, сотрудников, групп и шаблонов — положительные целые числа. ID запусков, тестовых писем, событий и снимков предпросмотра — UUID. Дата и время передаются в ISO 8601 с обозначением зоны (`Z` или смещение). В персональном расписании дополнительно используются дата `YYYY-MM-DD` и местное время `HH:mm`.

### Общая пагинация и ошибки

`page` — номер страницы от нуля, по умолчанию 0. `size` — от 1 до 100, по умолчанию 20. Обычная структура ответа страницы:

```json
{
  "items": [],
  "page": 0,
  "size": 20,
  "totalElements": 0
}
```

Общий формат бизнес-ошибки backend:

```json
{
  "code": "PROJECT_ACCESS_DENIED",
  "message": "Нет доступа к проекту"
}
```

| HTTP | Смысл |
|---|---|
| 400 | Неверные параметры, данные или неподдерживаемый режим. Например, `VALIDATION_ERROR`, `INVALID_PARAMETER`, `INVALID_PAGINATION`. |
| 401 | Нет действующего токена, либо неверные данные входа. |
| 403 | Операция запрещена текущему пользователю или ограничениями проекта. |
| 404 | Ресурс не найден или недоступен. |
| 409 | Конфликт состояния ресурса или ключа идемпотентности. |
| 410 | Срок жизни снимка предпросмотра истёк. |
| 429 | Превышен лимит запросов на тестовую отправку. |

`202 Accepted` означает, что сервис принял заявку на обработку. Результат отправки следует запрашивать по ID задания или запуска. `204 No Content` означает успешное завершение без тела.

## 1. Авторизация

### 1.1 POST /api/v1/auth/login — Вход

**Запрос**

```json
{
  "login": "manager_demo",
  "password": "<password>"
}
```

**Ответ — 200 OK**

```json
{
  "accessToken": "<accessToken>",
  "tokenType": "Bearer",
  "expiresIn": 3600,
  "user": {
    "id": 1,
    "login": "manager_demo",
    "role": "MANAGER"
  }
}
```

Роли `MANAGER` и `ADMIN`. Токен действует 3600 секунд. Неверные учётные данные или неактивный пользователь — `401 INVALID_CREDENTIALS`.

### 1.2 GET /api/v1/auth/me — Текущий пользователь

**Ответ — 200 OK**

```json
{
  "id": 1,
  "login": "manager_demo",
  "role": "MANAGER"
}
```

### 1.3 POST /api/v1/auth/logout — Выход

Передать Bearer-токен текущей сессии. Тела запроса нет. Сервер отзывает токен. **Ответ — 204 No Content.**

## 2. Проекты

### 2.1 POST /api/v1/projects — Создать проект

**Запрос**

```json
{
  "name": "Онбординг",
  "description": "Письма новым сотрудникам"
}
```

Администратор также может создать проект с ограниченной аудиторией:

```json
{
  "name": "Отдел продаж",
  "description": null,
  "recipientRestrictions": {
    "restricted": true,
    "departmentIds": [11, 12]
  }
}
```

Для `restricted: true` список разрешённых подразделений обязателен и непустой. Для `false` список пуст. Обычное создание проекта доступно менеджеру и администратору, создатель назначается участником.

**Ответ — 201 Created**

```json
{"id": 10, "name": "Онбординг", "description": "Письма новым сотрудникам"}
```

При некорректном ограничении — `400 INVALID_PROJECT_RESTRICTIONS`, если такой проект создаёт менеджер — `403 PROJECT_RESTRICTIONS_ACCESS_DENIED`.

### 2.2 GET /api/v1/projects — Список проектов

Параметры `page`, `size`. Менеджер видит проекты, в которых участвует. Администратор видит все доступные активные проекты.

**Ответ — 200 OK**

```json
{
  "items": [{"id": 10, "name": "Онбординг", "description": "Письма новым сотрудникам"}],
  "page": 0,
  "size": 20,
  "totalElements": 1
}
```

### 2.3 GET /api/v1/projects/{projectId} — Получить проект

**Ответ — 200 OK**

```json
{"id": 10, "name": "Онбординг", "description": "Письма новым сотрудникам"}
```

### 2.4 PATCH /api/v1/projects/{projectId} — Изменить название или описание

**Запрос**

```json
{"name": "Онбординг в 2027 году", "description": null}
```

Доступно создателю проекта и администратору. Передаются только изменяемые поля `name`, `description`. Значение `description: null` очищает описание.

**Ответ — 200 OK**

```json
{"id": 10, "name": "Онбординг в 2027 году", "description": null}
```

### 2.5 DELETE /api/v1/projects/{projectId} — Архивировать проект

Мягкое удаление проекта. Операция доступна создателю или администратору. При активной отправке возвращается `409 PROJECT_HAS_ACTIVE_DISPATCHES`.

**Ответ — 204 No Content.**

## 3. Кампании и черновики

### 3.1 POST /api/v1/projects/{projectId}/campaigns — Создать кампанию

**Запрос**

```json
{
  "name": "Добро пожаловать",
  "subject": "Первые шаги",
  "htmlBody": "<p>Здравствуйте, {{имя}}!</p>",
  "editorState": null,
  "sendMode": "INDIVIDUAL",
  "senderId": 4
}
```

Название обязательно. Остальные поля можно заполнить при последующем сохранении. `sendMode` — `COMMON` (значение по умолчанию) или `INDIVIDUAL`. `editorState` — JSON-состояние редактора. `senderId` — ID отправителя этого проекта, может отсутствовать до запуска.

**Ответ — 201 Created**

```json
{
  "projectId": 10,
  "id": 20,
  "name": "Добро пожаловать",
  "subject": "Первые шаги",
  "htmlBody": "<p>Здравствуйте, {{имя}}!</p>",
  "editorState": null,
  "sendMode": "INDIVIDUAL",
  "status": "DRAFT",
  "createdAt": "2026-12-18T10:00:00Z",
  "updatedAt": "2026-12-18T10:00:00Z",
  "senderId": 4
}
```

Этот формат `CampaignResponse` используется в пп. 3.2–3.4. Для персонализации доступны `{{имя}}`, `{{фио}}`, `{{город}}`, `{{подразделение}}`. При использовании общего письма личные переменные запрещены.

### 3.2 GET /api/v1/projects/{projectId}/campaigns — Список кампаний

Параметры `page`, `size`. Сортировка по последнему изменению и ID, от новых к старым. Возвращает страницу объектов `CampaignResponse` из п. 3.1.

**Ответ — 200 OK**

```json
{
  "items": [
    {
      "projectId": 10, "id": 20, "name": "Добро пожаловать",
      "subject": "Первые шаги", "htmlBody": "<p>Здравствуйте, {{имя}}!</p>",
      "editorState": null, "sendMode": "INDIVIDUAL", "status": "DRAFT",
      "createdAt": "2026-12-18T10:00:00Z", "updatedAt": "2026-12-18T10:00:00Z", "senderId": 4
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 1
}
```

### 3.3 GET /api/v1/campaigns/{campaignId} — Открыть кампанию

**Ответ — 200 OK.** Объект `CampaignResponse` в полном формате п. 3.1.

### 3.4 PUT /api/v1/campaigns/{campaignId} — Сохранить черновик

Передаётся тело той же формы, что при создании:

```json
{
  "name": "Добро пожаловать",
  "subject": "Обновлённая тема",
  "htmlBody": "<p>Добрый день!</p>",
  "editorState": null,
  "sendMode": "INDIVIDUAL",
  "senderId": 4
}
```

**Ответ — 200 OK.** Обновлённый `CampaignResponse`. Для кампании вне черновика — `409 CAMPAIGN_NOT_EDITABLE`. Выбор адресатов сохраняется через п. 5.2.

### 3.5 DELETE /api/v1/campaigns/{campaignId} — Удалить кампанию

Мягкое удаление. При незавершённых заданиях самой кампании или её напоминаний — `409 CAMPAIGN_HAS_ACTIVE_DISPATCH`.

**Ответ — 204 No Content.**

## 4. Справочники проекта и отправители

### 4.1 GET /api/v1/projects/{projectId}/departments — Подразделения

Возвращает доступные подразделения и связи родитель — потомок.

**Ответ — 200 OK**

```json
[
  {"id": 11, "name": "Продажи", "parentId": null},
  {"id": 12, "name": "Обучение", "parentId": 11}
]
```

### 4.2 GET /api/v1/projects/{projectId}/employees — Сотрудники

Параметры `q` (поиск по ФИО или email), `departmentId`, `includeChildDepartments=false`, `city`, `gender=M/F`, `page`, `size`. Область поиска ограничена проектом.

**Пример запроса**

```http
GET /api/v1/projects/10/employees?departmentId=11&gender=F&page=0&size=20
```

**Ответ — 200 OK**

```json
{
  "items": [
    {"id": 21, "fullName": "Анна Иванова", "email": "anna@example.test", "departmentId": 11, "city": "Москва"}
  ],
  "page": 0,
  "size": 20,
  "totalElements": 1
}
```

### 4.3 GET /api/v1/projects/{projectId}/recipient-filter-options — Города для фильтра

Параметры `q`, `page`, `size`. Значение `value` передаётся в фильтр города аудитории.

**Ответ — 200 OK**

```json
{"items": [{"value": "Москва", "label": "Москва"}], "page": 0, "size": 20, "totalElements": 1}
```

### 4.4 GET /api/v1/projects/{projectId}/groups — Внутренние группы получателей

Параметры `q`, `page`, `size`. ID внутренних групп передаются в `groupIds` при выборе адресатов.

**Ответ — 200 OK**

```json
{"items": [{"id": 31, "name": "Новые сотрудники"}], "page": 0, "size": 20, "totalElements": 1}
```

### 4.5 POST /api/v1/projects/{projectId}/groups — Создать внутреннюю группу

**Запрос**

```json
{
  "name": "Учебная команда",
  "employeeIds": [21, 22],
  "groupIds": [31]
}
```

Два списка ID обязательны, в том числе если они пусты. Можно включать другие доступные группы. При недоступных сотрудниках или группах возвращается `400 INVALID_GROUP_MEMBERS`.

**Ответ — 201 Created**

```json
{"id": 32, "name": "Учебная команда"}
```

### 4.6 DELETE /api/v1/projects/{projectId}/groups/{groupId} — Удалить внутреннюю группу

Мягкое удаление группы этого проекта. При отсутствии группы — `404 GROUP_NOT_FOUND`.

**Ответ — 204 No Content.**

### 4.7 GET /api/v1/projects/{projectId}/senders — Список отправителей

**Ответ — 200 OK**

```json
[
  {"id": 4, "email": "hr@example.test", "displayName": "HR-команда"}
]
```

### 4.8 POST /api/v1/projects/{projectId}/senders — Добавить отправителя

**Запрос**

```json
{"email": "hr@example.test", "displayName": "HR-команда"}
```

**Ответ — 201 Created**

```json
{"id": 4, "email": "hr@example.test", "displayName": "HR-команда"}
```

Повтор адреса в проекте — `409 SENDER_EMAIL_CONFLICT`. ID полученного отправителя используется как `senderId` в кампании.

## 5. Выбор адресатов

### Общая структура selection

```json
{
  "employeeIds": [21],
  "departmentIds": [11],
  "groupIds": [31],
  "includeChildDepartments": true,
  "filters": {
    "city": "Москва",
    "gender": "F"
  },
  "employeeEmails": ["anna@example.test"],
  "mailGroupEmails": ["news@example.test"]
}
```

- `employeeIds`, `departmentIds`, `groupIds`, `includeChildDepartments` и объект `filters` обязательны. Пустой выбор — пустые массивы. У фильтров допустимы `null`.
- `employeeEmails` — рабочие адреса конкретных сотрудников из локального справочника. Применяется проверка доступности проекта. Сотрудник, выбранный несколькими способами, учитывается один раз.
- `mailGroupEmails` — адреса внешних почтовых групп, введённые непосредственно в кампании. Каждый адрес является самостоятельным получателем. Состав почтовой группы раскрывает обслуживающая её почтовая система.
- Дочерние подразделения и вложенные внутренние группы раскрывает сервер. Фильтры города и пола применяются к сотрудникам. Дубли адресов исключаются.
- Оба массива email необязательны, пустое `mailGroupEmails` может отсутствовать в ответе. В ограниченном проекте введённые адреса почтовых групп запрещены (`403 MAIL_GROUPS_NOT_ALLOWED`).

### 5.1 GET /api/v1/campaigns/{campaignId}/recipients — Восстановить выбор

**Ответ — 200 OK**

```json
{
  "campaignId": 20,
  "selection": {
    "employeeIds": [21],
    "departmentIds": [],
    "groupIds": [],
    "includeChildDepartments": false,
    "filters": {"city": null, "gender": null},
    "employeeEmails": [],
    "mailGroupEmails": ["news@example.test"]
  }
}
```

### 5.2 PUT /api/v1/campaigns/{campaignId}/recipients — Сохранить выбор

**Запрос** — объект `selection` без внешней обёртки, как в общей структуре. PUT заменяет весь выбор адресатов черновика. Для удаления адреса почтовой группы передайте массив без этого адреса, либо `mailGroupEmails: []`. Остальные источники также должны присутствовать.

**Ответ — 200 OK.** Возвращает `campaignId` и обновлённый `selection`, как в п. 5.1.

Введённый сотрудник должен однозначно находиться и быть доступен. Ошибки: `400 INVALID_EMPLOYEE_EMAIL` / `INVALID_MAIL_GROUP_EMAIL`; `403 EMPLOYEE_EMAIL_UNAVAILABLE` / `MAIL_GROUPS_NOT_ALLOWED`; `409 CAMPAIGN_NOT_EDITABLE`.

### 5.3 POST /api/v1/campaigns/{campaignId}/recipients/preview — Предпросмотр адресатов

**Запрос**

```json
{
  "employeeIds": [21],
  "departmentIds": [],
  "groupIds": [],
  "includeChildDepartments": false,
  "filters": {"city": null, "gender": null},
  "employeeEmails": ["unknown@example.test"],
  "mailGroupEmails": ["news@example.test"],
  "sampleSize": 20
}
```

Предпросмотр создаёт снимок расчёта на 30 минут. Он доступен для черновика, выбор в кампании сохраняется отдельным PUT. `sampleSize` от 1 до 100, по умолчанию 20. Недоступный личный email показывается среди отклонённых.

**Ответ — 200 OK**

```json
{
  "previewId": "54d822b9-349d-41fe-ba96-bb53dbfb5d0c",
  "expiresAt": "2026-12-18T10:30:00Z",
  "campaignId": 20,
  "calculatedAt": "2026-12-18T10:00:00Z",
  "candidateCount": 3,
  "acceptedCount": 2,
  "rejectedCount": 1,
  "accepted": [
    {"employeeId": 21, "fullName": "Анна Иванова", "email": "anna@example.test", "recipientType": "EMPLOYEE"},
    {"employeeId": null, "fullName": "news@example.test", "email": "news@example.test", "recipientType": "MAIL_GROUP"}
  ],
  "rejected": [
    {"employeeId": null, "email": "unknown@example.test", "recipientType": "EMPLOYEE",
      "code": "EMPLOYEE_EMAIL_UNAVAILABLE", "message": "Адрес недоступен для этого проекта"}
  ],
  "rejectionSummary": [{"code": "EMPLOYEE_EMAIL_UNAVAILABLE", "count": 1}],
  "acceptedTruncated": false,
  "rejectedTruncated": false
}
```

Причины отклонения: `EMPLOYEE_NOT_AVAILABLE`, `EMPLOYEE_MASKED`, `EMPLOYEE_DISMISSED`, `FILTER_MISMATCH`, `EMAIL_UNAVAILABLE`, `DUPLICATE_EMAIL`, `EMPLOYEE_EMAIL_UNAVAILABLE`.

Почтовая группа узнаётся по `recipientType: "MAIL_GROUP"`, её `employeeId` равен `null`. При отображении нескольких таких строк следует учитывать адрес.

### 5.4 GET /api/v1/campaigns/{campaignId}/recipient-previews/{previewId}/items — Полный результат расчёта

Параметр `kind=accepted` или `kind=rejected` обязателен; также используются `page`, `size`.

**Ответ — 200 OK**

```json
{
  "previewId": "54d822b9-349d-41fe-ba96-bb53dbfb5d0c",
  "campaignId": 20,
  "kind": "accepted",
  "items": [{"employeeId": 21, "fullName": "Анна Иванова", "email": "anna@example.test", "recipientType": "EMPLOYEE"},
    {"employeeId": null, "fullName": "news@example.test", "email": "news@example.test", "recipientType": "MAIL_GROUP"}],
  "page": 0,
  "size": 20,
  "totalElements": 2
}
```

После истечения TTL — `410 RECIPIENT_PREVIEW_EXPIRED`; при изменении влияющих на доступность данных — `409 RECIPIENT_PREVIEW_STALE`; отсутствующий снимок — `404 RECIPIENT_PREVIEW_NOT_FOUND`. Перед фактическим запуском получатели из сохранённого выбора проверяются заново.

## 6. Шаблоны писем

### 6.1 POST /api/v1/projects/{projectId}/templates — Создать шаблон

**Запрос**

```json
{
  "name": "Приветствие",
  "htmlBody": "<p>Добро пожаловать!</p>",
  "editorState": null,
  "isPublic": false
}
```

**Ответ — 201 Created**

```json
{
  "id": 40,
  "projectId": 10,
  "name": "Приветствие",
  "htmlBody": "<p>Добро пожаловать!</p>",
  "editorState": null,
  "isPublic": false,
  "createdBy": 1,
  "createdAt": "2026-12-18T10:00:00Z",
  "updatedAt": "2026-12-18T10:00:00Z"
}
```

Это полный формат `TemplateDto.Full`.

### 6.2 GET /api/v1/projects/{projectId}/templates — Список шаблонов

`scope=own` — шаблоны проекта, `public` — доступные публичные, `all` — оба вида (по умолчанию). Возвращается массив кратких записей.

**Ответ — 200 OK**

```json
[
  {"id": 40, "projectId": 10, "name": "Приветствие", "isPublic": false,
    "createdBy": 1, "createdAt": "2026-12-18T10:00:00Z", "updatedAt": "2026-12-18T10:00:00Z"}
]
```

### 6.3 GET /api/v1/templates/{id} — Открыть шаблон

**Ответ — 200 OK.** Полный формат п. 6.1, включая HTML и состояние редактора. Применение шаблона к кампании — загрузка этого содержимого и сохранение в черновике по п. 3.4.

### 6.4 PUT /api/v1/templates/{id} — Обновить шаблон

**Запрос**

```json
{"name": "Приветствие", "htmlBody": "<p>Рады вас видеть!</p>", "editorState": null}
```

**Ответ — 200 OK.** Обновлённый полный шаблон. Изменение видимости — отдельной ручкой.

### 6.5 PATCH /api/v1/templates/{id}/visibility — Изменить видимость

**Запрос**

```json
{"isPublic": true}
```

**Ответ — 200 OK.** Полный шаблон с новой видимостью.

### 6.6 DELETE /api/v1/templates/{id} — Удалить шаблон

**Ответ — 204 No Content.** Мягкое удаление. Право на изменение и удаление определяется доступом к проекту-владельцу. Изменение чужого публичного шаблона без доступа к его проекту — `403 TEMPLATE_NOT_EDITABLE`. Отсутствующий шаблон — `404 TEMPLATE_NOT_FOUND`.

## 7. Тестовое письмо

### 7.1 POST /api/v1/campaigns/{campaignId}/test-send — Отправить тест

**Запрос**

```json
{
  "to": "test@example.test",
  "previewEmployeeId": 21,
  "trackingEnabled": true
}
```

`previewEmployeeId` — необязательный сотрудник для подстановки переменных. Если поле опущено, используется связанный с текущим пользователем сотрудник. `trackingEnabled` по умолчанию false. Тест доступен для черновика с заполненной темой, адресом отправителя и телом.

**Ответ — 202 Accepted**

```json
{"testMessageId": "a03bf0bf-71ff-4cf5-8199-cfbeb67dd266", "status": "QUEUED"}
```

Лимит — 10 тестовых запросов за 60 секунд на пользователя, затем `429 TOO_MANY_REQUESTS`. Типовые ошибки: `SUBJECT_REQUIRED`, `EMPTY_EMAIL_BODY`, `SENDER_REQUIRED`, `INVALID_SENDER`, `EMPLOYEE_ACCESS_DENIED`, `CAMPAIGN_NOT_EDITABLE`.

### 7.2 GET /api/v1/campaigns/{campaignId}/test-messages/{testMessageId} — Состояние теста

**Ответ — 200 OK**

```json
{
  "testMessageId": "a03bf0bf-71ff-4cf5-8199-cfbeb67dd266",
  "campaignId": 20,
  "status": "SENT",
  "errorCode": null,
  "acceptedAt": "2026-12-18T10:00:00Z",
  "finishedAt": "2026-12-18T10:00:02Z",
  "tracking": {
    "enabled": true,
    "opened": true,
    "clicked": true,
    "firstOpenedAt": "2026-12-18T10:01:00Z",
    "firstClickedAt": "2026-12-18T10:01:30Z",
    "lastSyncedAt": "2026-12-18T10:02:00Z"
  }
}
```

При выключенном tracking флаги открытия и клика остаются false. Тестовые письма и их события учитываются отдельно от массовой рассылки.

## 8. Запуск, расписание и отмена

### 8.1 POST /api/v1/campaigns/{campaignId}/dispatch-preview — Предупреждения перед запуском

Проверяет сохранённый черновик и выбранное время, рассчитывает приоритет. Запуск и задания при этом не создаются.

**Запрос** для немедленной отправки:

```json
{"mode": "IMMEDIATE"}
```

Для запланированной отправки принимается любой вариант тела из п. 8.3.

**Ответ — 200 OK**

```json
{
  "recipientCount": 99,
  "priority": "HIGH",
  "plannedStartAt": "2026-12-18T10:00:00Z",
  "estimatedFinishAt": null,
  "warnings": [
    {"code": "QUEUE_BUSY", "message": "Сейчас выполняется другая рассылка. Новая отправка может занять больше времени."}
  ]
}
```

`QUEUE_BUSY` означает занятую очередь при запуске сразу, `SCHEDULE_OVERLAP` — совпадение запланированных минут с другой кампанией. Предупреждения информационные. В проверенном коде `HIGH` соответствует аудитории до 100 получателей включительно, `LOW` — больше 100. Расчёт времени завершения пока возвращает `null`.

### 8.2 POST /api/v1/campaigns/{campaignId}/send — Запустить сейчас

```http
POST /api/v1/campaigns/20/send
Authorization: Bearer <accessToken>
Idempotency-Key: 45d22fc5-a19d-4ed2-9350-13d17fe7cbea
```

Тела запроса нет. Используются сохранённый черновик, отправитель и адресаты. Непосредственно перед созданием заданий сервер пересчитывает допустимую аудиторию. Индивидуальный режим создаёт задания на отдельных адресатов, общий режим объединяет обычных получателей через BCC. Для почтовых групп создаются отдельные задания без персональных переменных.

**Ответ — 202 Accepted**

```json
{
  "dispatchId": "e4af5740-ce39-4cff-b854-1a2f06105e5b",
  "campaignId": 20,
  "status": "QUEUED",
  "recipientCount": 2
}
```

Повтор запроса с тем же ключом и теми же параметрами возвращает исходный запуск. Другие параметры с тем же ключом — `409 IDEMPOTENCY_CONFLICT`. Возможны `400 RECIPIENTS_REQUIRED`, `SUBJECT_REQUIRED`, `SENDER_REQUIRED`, `MAIL_GROUP_PERSONALIZATION_UNSUPPORTED` и `403 MAIL_GROUPS_NOT_ALLOWED`. Отправку выполняет обработчик очереди при включённом в конфигурации RabbitMQ.

### 8.3 POST /api/v1/campaigns/{campaignId}/schedule — Запланировать

Заголовок `Idempotency-Key: <UUID>` обязателен, как при немедленном запуске. Поддерживаются следующие три формата.

**В заданное время**

```json
{"mode": "FIXED", "scheduledAt": "2027-01-15T12:00:00+03:00"}
```

Для совместимости `mode` может быть опущен при передаче `scheduledAt`. Момент должен находиться в будущем.

**По активности**

```json
{
  "mode": "ACTIVITY",
  "sendDate": "2027-01-15",
  "timeZone": "Europe/Moscow",
  "standardTime": "15:00"
}
```

Сервер использует первые зарегистрированные открытия предыдущих писем сотрудника из разных проектов. При одном открытии — его местное время, при нескольких — медиана времени с округлением до часа. Для сотрудника без истории письмо становится готовым при старте кампании (при наступлении выбранной даты либо сразу для текущей даты). Если типичное время непригодно для выбранной даты, используется резервное `standardTime`; если оно уже прошло, используется момент старта. Фактическая передача письма в SMTP зависит от очереди и лимита.

**В местное время сотрудника**

```json
{
  "mode": "RECIPIENT_TZ",
  "sendDate": "2027-01-15",
  "localTime": "12:00"
}
```

Для каждого сотрудника сервер переводит выбранное местное время из его часового пояса в UTC. Прошедшее или несуществующее местное время отклоняется. Режимы ACTIVITY и RECIPIENT_TZ доступны для индивидуальной рассылки сотрудникам с известным часовым поясом.

**Ответ — 202 Accepted**, пример для ACTIVITY:

```json
{
  "dispatchId": "e4af5740-ce39-4cff-b854-1a2f06105e5b",
  "campaignId": 20,
  "status": "SCHEDULED",
  "recipientCount": 2,
  "scheduledAt": "2027-01-15T12:00:00Z",
  "scheduleMode": "ACTIVITY"
}
```

Для персонального расписания `scheduledAt` соответствует первому моменту готовности, а `scheduleMode` принимает ACTIVITY или RECIPIENT_TZ. В фиксированном режиме `scheduleMode` может отсутствовать. Ошибки: `400 INVALID_SCHEDULED_AT`, `INVALID_TIME_ZONE`, `UNSUPPORTED_SCHEDULE_MODE`; `409 IDEMPOTENCY_CONFLICT`, `CAMPAIGN_NOT_EDITABLE`.

### 8.4 GET /api/v1/dispatches/{dispatchId} — Прогресс запуска

**Ответ — 200 OK**

```json
{
  "dispatchId": "e4af5740-ce39-4cff-b854-1a2f06105e5b",
  "campaignId": 20,
  "status": "SENDING",
  "total": 3,
  "scheduled": 1,
  "queued": 1,
  "sending": 0,
  "sent": 1,
  "failed": 0,
  "unknown": 0,
  "cancelled": 0,
  "scheduleMode": "ACTIVITY",
  "scheduledAt": "2027-01-15T12:00:00Z"
}
```

Возможные статусы запуска: `SCHEDULED`, `QUEUED`, `SENDING`, `COMPLETED`, `CANCELLING`, `PARTIALLY_CANCELLED`, `CANCELLED`. `total` — число заданий, в общем режиме оно может отличаться от числа адресатов. `scheduled` и `skipped` опускаются при нуле; `scheduledAt` и `scheduleMode` могут отсутствовать. COMPLETED означает завершение обработки, результат по каждому виду исхода отражают счётчики. `SENT` означает принятие SMTP, получение адресатом оценивается по событиям tracking.

### 8.5 POST /api/v1/campaigns/{campaignId}/cancel — Отмена кампании

Тела запроса нет. Останавливает ожидающие задания кампании. Уже принятые SMTP письма и метрики сохраняются.

**Ответ — 200 OK.** Формат прогресса п. 8.4, пример:

```json
{
  "dispatchId": "e4af5740-ce39-4cff-b854-1a2f06105e5b",
  "campaignId": 20, "status": "PARTIALLY_CANCELLED", "total": 3,
  "queued": 0, "sending": 0, "sent": 1, "failed": 0, "unknown": 0, "cancelled": 2
}
```

Если кампания больше не подлежит отмене — `409 CAMPAIGN_NOT_CANCELLABLE`.

## 9. Напоминания и серии

### 9.1 POST /api/v1/campaigns/{campaignId}/reminders — Создать напоминание

Заголовок `Idempotency-Key: <UUID>` обязателен. ID в пути — основная кампания.

**Запрос**

```json
{
  "name": "Напоминание о регистрации",
  "subject": "Регистрация ещё открыта",
  "htmlBody": "<p>Заполните заявку до пятницы.</p>",
  "scheduledAt": "2027-01-18T12:00:00+03:00",
  "audience": "NOT_OPENED"
}
```

`ALL` — безусловное напоминание аудитории основной кампании (по умолчанию). `NOT_OPENED` — условное напоминание после запуска индивидуальной рассылки, для сотрудников без события прочтения/клика по исходному письму. Условие проверяется в момент отправки, неподходящие задания пропускаются. Несовместимый сценарий — `400 REMINDER_AUDIENCE_UNSUPPORTED`.

**Ответ — 201 Created**

```json
{
  "campaignId": 23,
  "parentCampaignId": 20,
  "dispatchId": "bcc6080f-afb1-42b0-8022-d9779d855496",
  "name": "Напоминание о регистрации",
  "subject": "Регистрация ещё открыта",
  "status": "SCHEDULED",
  "scheduledAt": "2027-01-18T09:00:00Z",
  "audience": "NOT_OPENED"
}
```

### 9.2 GET /api/v1/campaigns/{campaignId}/reminders — Напоминания кампании

Возвращает массив напоминаний с фактическим состоянием, отсортированный по времени отправки и ID.

**Ответ — 200 OK**

```json
[
  {"campaignId": 23, "parentCampaignId": 20, "dispatchId": "bcc6080f-afb1-42b0-8022-d9779d855496",
    "name": "Напоминание о регистрации", "subject": "Регистрация ещё открыта",
    "status": "SCHEDULED", "scheduledAt": "2027-01-18T09:00:00Z", "audience": "NOT_OPENED"}
]
```

### 9.3 POST /api/v1/campaigns/{campaignId}/series/cancel — Отменить серию

Отмена основной кампании и её активных напоминаний; завершённые запуски сохраняются. ID в пути — основная кампания.

**Ответ — 200 OK**

```json
{
  "parentCampaignId": 20,
  "affectedDispatches": [
    {"dispatchId": "bcc6080f-afb1-42b0-8022-d9779d855496", "campaignId": 23, "status": "CANCELLED",
      "total": 2, "scheduledAt": "2027-01-18T09:00:00Z", "queued": 0, "sending": 0,
      "sent": 0, "failed": 0, "unknown": 0, "cancelled": 2}
  ]
}
```

## 10. Статистика и отчёты

### 10.1 GET /api/v1/campaigns/{campaignId}/statistics — Статистика кампании

**Ответ — 200 OK**

```json
{
  "campaignId": 20,
  "sentMessages": 100,
  "uniqueOpenedMessages": 55,
  "uniqueClickedMessages": 25,
  "lastSyncedAt": "2026-12-18T11:20:00Z"
}
```

Учитываются отправленные задания массовой рассылки, принятые SMTP. Открытия и клики считаются по уникальным письмам; повторные события сохраняются отдельно. Клик учитывается также как открытие. Для почтовой группы показатели относятся к её адресу, для общего письма — к экземпляру письма.

### 10.2 GET /api/v1/campaigns/{campaignId}/statistics/opening-dynamics — Скорость открытий

Накопительная динамика числа писем с зарегистрированным открытием в течение первых 15, 30 и 60 минут после первого приёма письма SMTP.

**Ответ — 200 OK**

```json
{
  "campaignId": 20,
  "startedAt": "2026-12-18T10:00:00Z",
  "asOf": "2026-12-18T11:20:00Z",
  "sentMessages": 100,
  "uniqueOpenedMessages": 55,
  "points": [
    {"minutes": 15, "uniqueOpenedMessages": 24, "isComplete": true},
    {"minutes": 30, "uniqueOpenedMessages": 39, "isComplete": true},
    {"minutes": 60, "uniqueOpenedMessages": 51, "isComplete": true}
  ]
}
```

Значение 39 включает первые 24. Пока соответствующее время не прошло, `isComplete=false`. Запоздавшие события могут уточнить результат. Если SMTP ещё не принял письма, `startedAt=null`, `points=[]`.

### 10.3 GET /api/v1/projects/{projectId}/reports/campaigns — Отчёт проекта или кампании

Параметры `campaignId` (необязательно), `from`, `to`, `page`, `size`. Период передаётся парой ISO 8601 дат со смещением часового пояса. Символ `+` в URL кодируется как `%2B`.

```http
GET /api/v1/projects/10/reports/campaigns?from=2026-12-01T00:00:00%2B03:00&to=2027-01-01T00:00:00%2B03:00&page=0&size=20
```

При фильтрации берутся кампании по `reportAt` в диапазоне `[from, to)`. `reportAt` — время первого приёма письма по SMTP, а для рассылки, завершившейся ошибками без успешно отправленных писем, — время первого начала обработки. События кампаний учитываются в агрегатах за всю историю. При отчёте по кампании достаточно `campaignId`.

**Ответ — 200 OK**

```json
{
  "items": [
    {"campaignId": 20, "name": "Обучение", "status": "COMPLETED",
      "firstSentAt": "2026-12-18T10:00:00Z", "reportAt": "2026-12-18T10:00:00Z",
      "sentMessages": 100, "failedMessages": 0, "cancelledMessages": 0,
      "uniqueOpenedMessages": 55, "uniqueClickedMessages": 25},
    {"campaignId": 25, "name": "Проверка ошибок", "status": "FAILED",
      "firstSentAt": null, "reportAt": "2026-12-18T09:00:00Z",
      "sentMessages": 0, "failedMessages": 2, "cancelledMessages": 0,
      "uniqueOpenedMessages": 0, "uniqueClickedMessages": 0}
  ],
  "page": 0,
  "size": 20,
  "totalElements": 2
}
```

Частично отменённые рассылки с отправленными письмами входят в отчёт, их метрики сохраняются. `400 INVALID_PERIOD` — передана только одна граница или неправильный порядок дат. Удалённые кампании исключаются из отчёта.

### 10.4 GET /api/v1/projects/{projectId}/reports/campaigns/export — Скачать XLSX

Параметры `campaignId`, `from`, `to` соответствуют п. 10.3. Экспортируются все строки подходящего отчёта.

**Ответ — 200 OK**, бинарный XLSX. Заголовки:

```http
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="campaigns-report.xlsx"
```

## 11. Tracking — внешний модуль метрик

Перед отправкой письма backend регистрирует код открытия и редиректы в tracking, затем встраивает пиксель и ссылки в HTML. Tracking получает HTTP-события, основной backend по служебной интеграции периодически получает и подтверждает их. События связываются с письмом по коду.

### 11.1 PUT /integration/v1/tracking/{code} — Регистрация кода пикселя

Требуется `Authorization: Bearer <serviceToken>`. Код — 22–128 символов из букв латинского алфавита, цифр, подчёркивания и дефиса.

**Запрос**

```json
{"type": "OPEN", "targetUrl": null}
```

**Ответ — 201 Created**, для ранее зарегистрированного кода — 200 OK:

```json
{"code": "ExampleOpenCode00000001", "type": "OPEN"}
```

### 11.2 PUT /integration/v1/tracking/{message}/links/{link} — Зарегистрировать ссылку

Требуется служебная авторизация. `message` — зарегистрированный код пикселя письма, `link` — случайный код перехода.

**Запрос**

```json
{"url": "https://example.org/reminder"}
```

**Ответ — 201 Created**, без тела. Допустимы абсолютные HTTP/HTTPS-адреса с хостом. Повтор кода ссылки или неизвестный код письма — 409 Conflict. Некорректный запрос — 400.

### 11.3 GET /p/{code} — Зафиксировать открытие

Публичный адрес пикселя. Если код существует, создаётся событие открытия с уникальным ID.

**Ответ — 200 OK**, прозрачный GIF 1×1, `Content-Type: image/gif`, `Cache-Control: no-store`. При неизвестном коде также возвращается GIF, событие при этом не создаётся.

### 11.4 GET /c/{code} — Зафиксировать переход

Публичный адрес ссылки. Создаёт событие клика и перенаправляет по зарегистрированному исходному URL.

**Ответ — 302 Found**

```http
Location: https://example.org/reminder
Cache-Control: no-store
```

Неизвестный код — 404 Not Found.

### 11.5 GET /r/{code} — Альтернативный адрес перехода

Действует аналогично `/c/{code}`. Используется для переписанных ссылок в письме. **Ответ — 302 Found** с `Location`, либо 404 для неизвестного кода.

### 11.6 GET /integration/v1/tracking/events — Получить события

Служебная авторизация обязательна. Ответ — массив ещё не подтверждённых событий, до 100 за запрос, в порядке времени и ID.

**Ответ — 200 OK**

```json
[
  {
    "id": "97ecaa70-971b-4bbf-953f-55f0a6623c50",
    "code": "ExampleOpenCode00000001",
    "link": null,
    "time": "2026-12-18T10:01:00Z",
    "ip": "192.0.2.10"
  },
  {
    "id": "61b08b8c-82db-4fc6-a981-155f1be480e1",
    "code": "ExampleOpenCode00000001",
    "link": "ExampleLinkCode00000001",
    "time": "2026-12-18T10:02:00Z",
    "ip": "192.0.2.10"
  }
]
```

`code` — код письма, `link: null` — открытие, непустой `link` — клик. Поле `time` содержит момент события. `ip` добавлено в проверенной тестовой ветке; оно допускает null, а в версии `origin/dev` без IP-доработки отсутствует. Примеры адреса IP взяты из диапазона документационных адресов.

### 11.7 POST /integration/v1/tracking/events/ack — Подтвердить получение

После сохранения событий во внутренней БД backend подтверждает их по UUID. Передаётся непустой JSON-массив, до 100 элементов.

**Запрос**

```json
[
  "97ecaa70-971b-4bbf-953f-55f0a6623c50",
  "61b08b8c-82db-4fc6-a981-155f1be480e1"
]
```

**Ответ — 204 No Content.** Повторное получение того же ID безопасно для записей событий внутреннего контура. В IP-ветке ACK также очищает сохранённый IP в публичной БД; срок хранения IP в ней для неподтверждённых событий и во внутренней БД задаётся конфигурацией. При отсутствии правильного служебного токена — 401.



