import {http, HttpResponse} from 'msw'
import type {
  Campaign,
  CampaignRequest,
  TestMessageStatus,
  TestSendRequest,
  TestSendResponse
} from "@/entities/campaigns/model/types.ts";
// Только в моках: списки проектов и отправителей нужны для 404 / INVALID_SENDER
import {mockProjects} from "@/entities/projects/api/mocks.ts";
import {mockSenders} from "@/entities/senders/api/mocks.ts";
import {mailVariables} from "@/entities/editor/model/mail-variables.ts";
import {ENDPOINTS} from "@/shared/config";
import {uuid} from "@/shared/lib/uuid";
import {mockError, mockUrl as url, nowIso, paginate, requireAuth} from "@/shared/api/mock-utils.ts";
import {composeMail, mail} from "./mock-mail.ts";

type ProjectParams = { projectId: string }
type CampaignParams = { campaignId: string }

/** employeeId текущего мок-пользователя: test-send разрешает подставлять только его данные */
const MOCK_EMPLOYEE_ID = 1

/** Переменные берём из панели редактора (' {{имя}}' → 'имя'), чтобы мок и редактор не разъезжались.
 *  На бэке тот же список захардкожен в PersonalizationService */
const KNOWN_VARIABLES: string[] = mailVariables.map(({ token }) => token.trim().slice(2, -2))

// экспорт — для моков запуска в app/mocks/launch.ts (статус меняется при отправке)
export const mockCampaigns: Campaign[] = [
  {
    id: 1, projectId: 1, senderId: 1,
    name: 'Новости компании за ноябрь',
    subject: 'Главные события и планы на ноябрь',
    htmlBody: composeMail(
      mail.title('Здравствуйте, {{имя}}!'),
      mail.text('Собрали главные события ноября и планы на конец года — всё, что важно знать команде.'),
      mail.h2('Главное за месяц'),
      mail.text('Открыли новый офис в городе {{город}}, запустили программу наставничества и обновили корпоративный портал.'),
      mail.divider(),
      mail.h3('Что дальше'),
      mail.text('В декабре подведём итоги года и проведём общую встречу. Подробности — в следующем письме.'),
      mail.button('Читать на портале', 'https://portal.company.ru/news'),
    ),
    editorState: null, sendMode: 'COMMON', status: 'DRAFT',
    createdAt: '2026-11-01T09:00:00Z', updatedAt: '2026-11-06T12:30:00Z',
  },
  {
    id: 2, projectId: 1, senderId: 1,
    name: 'Приглашение на вебинар',
    subject: 'Приглашаем на вебинар по развитию команды',
    htmlBody: composeMail(
      mail.title('{{имя}}, приглашаем на вебинар'),
      mail.text('Поговорим о том, как выстраивать работу в распределённой команде и не терять фокус.'),
      mail.columns(
        [mail.h3('Когда'), mail.text('10 ноября, 15:00 по Москве')],
        [mail.h3('Где'), mail.text('Онлайн, ссылка придёт за час до начала')],
      ),
      mail.button('Зарегистрироваться', 'https://portal.company.ru/webinar'),
    ),
    editorState: null, sendMode: 'INDIVIDUAL', status: 'SCHEDULED',
    createdAt: '2026-11-02T10:00:00Z', updatedAt: '2026-11-06T14:00:00Z',
  },
  {
    id: 3, projectId: 1, senderId: 2,
    name: 'Опрос сотрудников',
    subject: 'Поделитесь мнением о работе в компании',
    htmlBody: composeMail(
      mail.h1('Ваше мнение важно'),
      mail.text('{{имя}}, ответьте на 10 вопросов об условиях работы — это займёт около пяти минут. Опрос анонимный.'),
      mail.button('Пройти опрос', 'https://portal.company.ru/survey'),
    ),
    editorState: null, sendMode: 'COMMON', status: 'SENDING',
    createdAt: '2026-11-03T08:00:00Z', updatedAt: '2026-11-06T15:00:00Z',
  },
  {
    id: 4, projectId: 1, senderId: 2,
    name: 'Итоги октября',
    subject: 'Наши достижения за октябрь',
    htmlBody: composeMail(
      mail.h1('Итоги октября'),
      mail.text('Спасибо команде за отличный месяц!'),
      mail.columns(
        [mail.h2('+18%'), mail.text('рост числа клиентов')],
        [mail.h2('3 релиза'), mail.text('вышли точно в срок')],
      ),
      mail.divider(),
      mail.text('Полный отчёт с цифрами по отделам — на портале.'),
    ),
    editorState: null, sendMode: 'COMMON', status: 'SENT',
    createdAt: '2026-10-30T09:00:00Z', updatedAt: '2026-11-01T11:00:00Z',
  },
  {
    id: 5, projectId: 1, senderId: 1,
    name: 'Напоминание об обучении',
    subject: 'Не забудьте завершить обязательное обучение',
    htmlBody: composeMail(
      mail.title('{{имя}}, напоминаем об обучении'),
      mail.text('До конца недели нужно завершить курсы «Информационная безопасность» и «Охрана труда».'),
      mail.button('Перейти к курсам', 'https://learn.company.ru'),
    ),
    editorState: null, sendMode: 'INDIVIDUAL', status: 'CANCELLING',
    createdAt: '2026-11-04T07:30:00Z', updatedAt: '2026-11-06T15:10:00Z',
  },
  {
    id: 6, projectId: 1, senderId: 1,
    name: 'Встреча с руководством',
    subject: 'Приглашение на общую встречу',
    htmlBody: composeMail(
      mail.h1('Встреча с руководством'),
      mail.text('Обсудим планы компании на следующий год и ответим на ваши вопросы. Вопросы можно прислать заранее.'),
      mail.divider(),
      mail.text('Большой зал, 3 этаж. Для удалённых сотрудников будет трансляция.'),
    ),
    editorState: null, sendMode: 'COMMON', status: 'CANCELLED',
    createdAt: '2026-11-02T12:00:00Z', updatedAt: '2026-11-05T09:30:00Z',
  },
  {
    id: 7, projectId: 1, senderId: 1,
    name: 'Приветствие новых сотрудников',
    subject: 'Добро пожаловать в команду!',
    htmlBody: composeMail(
      mail.title('Добро пожаловать в команду, {{имя}}!'),
      mail.text('Собрали всё, что пригодится в первые рабочие дни.'),
      mail.h3('Первая неделя'),
      mail.text('Получите пропуск на ресепшене, настройте рабочую почту и познакомьтесь с наставником.'),
      mail.button('Открыть памятку', 'https://portal.company.ru/onboarding'),
    ),
    editorState: null, sendMode: 'INDIVIDUAL', status: 'FAILED',
    createdAt: '2026-11-05T08:00:00Z', updatedAt: '2026-11-06T10:15:00Z',
  },
  {
    // Черновик без отправителя — для проверки SENDER_REQUIRED
    id: 8, projectId: 2, senderId: null,
    name: 'Плановые работы на серверах',
    subject: 'В субботу сервисы будут недоступны с 10:00 до 12:00',
    htmlBody: composeMail(
      mail.h1('Плановые работы'),
      mail.text('В субботу с 10:00 до 12:00 обновляем серверы. Почта, портал и CRM будут недоступны.'),
      mail.h3('Что сделать заранее'),
      mail.text('Сохраните открытые документы и завершите сессии в рабочих системах до 10:00.'),
    ),
    editorState: null, sendMode: 'COMMON', status: 'DRAFT',
    createdAt: '2026-11-07T09:00:00Z', updatedAt: '2026-11-07T09:00:00Z',
  },
  // У проекта 3 кампаний нет — для проверки пустого состояния
]

let nextCampaignId = mockCampaigns.length + 1

/** Время принятых тестовых писем — для лимита 10 штук за 60 секунд */
const testSendLog: number[] = []

const mockTestMessages = new Map<string, { campaignId: number; acceptedAtMs: number; acceptedAt: string }>()

const projectNotFound = () => mockError(404, 'PROJECT_NOT_FOUND', 'Проект не найден')
const campaignNotFound = () => mockError(404, 'CAMPAIGN_NOT_FOUND', 'Кампания не найдена')

const validate = (body: CampaignRequest) => {
  if (!body.name?.trim()) {
    return mockError(400, 'VALIDATION_ERROR', 'Название кампании не должно быть пустым')
  }
  if (body.sendMode !== 'COMMON' && body.sendMode !== 'INDIVIDUAL') {
    return mockError(400, 'VALIDATION_ERROR', 'Некорректный режим отправки')
  }
  return null
}

/** Как resolveSender на бэке: null допустим, чужой или несуществующий — ошибка */
const checkSender = (projectId: number, senderId: number | null | undefined) => {
  if (senderId == null) return null

  const sender = mockSenders.find((s) => s.id === senderId)
  if (!sender) return mockError(404, 'SENDER_NOT_FOUND', 'Отправитель не найден')
  if (sender.projectId !== projectId) {
    return mockError(400, 'INVALID_SENDER', 'Отправитель принадлежит другому проекту')
  }
  return null
}

const isEmail = (value: string | undefined) =>
  !!value && value.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

const findCampaign = (campaignId: string) => mockCampaigns.find((c) => c.id === Number(campaignId))

export const campaignsHandlers = [
  // POST /projects/{projectId}/campaigns — создать черновик
  http.post<ProjectParams, CampaignRequest>(
    url(ENDPOINTS.PROJECTS_CAMPAIGNS(':projectId')),
    async ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized

      const projectId = Number(params.projectId)
      if (!mockProjects.some((p) => p.id === projectId)) return projectNotFound()

      const body = await request.json()
      const invalid = validate(body) ?? checkSender(projectId, body.senderId)
      if (invalid) return invalid

      const now = nowIso()
      const campaign: Campaign = {
        id: nextCampaignId++,
        projectId,
        name: body.name.trim(),
        subject: body.subject ?? '',
        htmlBody: body.htmlBody ?? '',
        senderId: body.senderId ?? null,
        editorState: body.editorState ?? null,
        sendMode: body.sendMode,
        status: 'DRAFT',
        createdAt: now,
        updatedAt: now,
      }
      mockCampaigns.push(campaign)

      return HttpResponse.json(campaign, { status: 201 })
    },
  ),

  // GET /projects/{projectId}/campaigns — кампании проекта (с пагинацией)
  http.get<ProjectParams>(url(ENDPOINTS.PROJECTS_CAMPAIGNS(':projectId')), ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const projectId = Number(params.projectId)
    if (!mockProjects.some((p) => p.id === projectId)) return projectNotFound()

    const items = mockCampaigns
      .filter((c) => c.projectId === projectId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

    return HttpResponse.json(paginate(items, request))
  }),

  // GET /campaigns/{campaignId} — открыть письмо в редакторе
  http.get<CampaignParams>(url(ENDPOINTS.CAMPAIGNS(':campaignId')), ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const campaign = findCampaign(params.campaignId)
    return campaign ? HttpResponse.json(campaign) : campaignNotFound()
  }),

  // PUT /campaigns/{campaignId} — сохранить черновик (только DRAFT)
  http.put<CampaignParams, CampaignRequest>(
    url(ENDPOINTS.CAMPAIGNS(':campaignId')),
    async ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized

      const campaign = findCampaign(params.campaignId)
      if (!campaign) return campaignNotFound()

      if (campaign.status !== 'DRAFT') {
        return mockError(409, 'CAMPAIGN_NOT_EDITABLE', 'Можно изменять только черновик')
      }

      const body = await request.json()
      const invalid = validate(body) ?? checkSender(campaign.projectId, body.senderId)
      if (invalid) return invalid

      Object.assign(campaign, {
        name: body.name.trim(),
        subject: body.subject ?? '',
        htmlBody: body.htmlBody ?? '',
        senderId: body.senderId ?? null,
        editorState: body.editorState ?? null,
        sendMode: body.sendMode,
        updatedAt: nowIso(),
      } satisfies Partial<Campaign>)

      return HttpResponse.json(campaign)
    },
  ),

  // DELETE /campaigns/{campaignId} — мягко удалить кампанию
  http.delete<CampaignParams>(url(ENDPOINTS.CAMPAIGNS(':campaignId')), ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const index = mockCampaigns.findIndex((c) => c.id === Number(params.campaignId))
    if (index === -1) return campaignNotFound()

    const campaign = mockCampaigns[index]
    if (
      campaign.status === 'SCHEDULED' ||
      campaign.status === 'QUEUED' ||
      campaign.status === 'SENDING' ||
      campaign.status === 'CANCELLING'
    ) {
      return mockError(409, 'CAMPAIGN_HAS_ACTIVE_DISPATCH', 'Сначала отмените активную или запланированную рассылку')
    }

    mockCampaigns.splice(index, 1)
    return new HttpResponse(null, { status: 204 })
  }),

  // POST /campaigns/{campaignId}/test-send — тестовое письмо по СОХРАНЁННОМУ черновику.
  // Проверки в том же порядке, что в TestSendService / TestEmailService на бэке
  http.post<CampaignParams, TestSendRequest>(
    url(ENDPOINTS.CAMPAIGNS_TEST(':campaignId')),
    async ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized

      const body = await request.json()

      if (!isEmail(body.to?.trim())) {
        return HttpResponse.json({
          code: 'VALIDATION_ERROR',
          message: 'Требуется один корректный email без имени и переносов строк',
          details: [{ field: 'to', message: 'Некорректный адрес' }],
        }, { status: 400 })
      }

      const campaign = findCampaign(params.campaignId)
      if (!campaign) return campaignNotFound()

      if (campaign.status !== 'DRAFT') {
        return mockError(409, 'CAMPAIGN_NOT_EDITABLE', 'Тестовая отправка доступна только для черновика')
      }
      if (!campaign.subject.trim()) {
        return mockError(400, 'SUBJECT_REQUIRED', 'Заполните тему письма')
      }
      if (campaign.senderId == null) {
        return mockError(400, 'SENDER_REQUIRED', 'Выберите отправителя')
      }
      const senderError = checkSender(campaign.projectId, campaign.senderId)
      if (senderError) return senderError

      if (body.previewEmployeeId != null && body.previewEmployeeId !== MOCK_EMPLOYEE_ID) {
        return mockError(403, 'EMPLOYEE_ACCESS_DENIED', 'Для тестового письма доступны только данные вашего сотрудника')
      }

      if (!campaign.htmlBody.trim()) {
        return mockError(400, 'EMPTY_EMAIL_BODY', 'Заполните текст письма')
      }
      const unknown = [...campaign.htmlBody.matchAll(/\{\{([^{}]*)\}\}/g)]
        .map((match) => match[1].trim())
        .find((variable) => !KNOWN_VARIABLES.includes(variable))
      if (unknown !== undefined) {
        return mockError(400, 'UNKNOWN_VARIABLE', `Неизвестная переменная: ${unknown}`)
      }

      const now = Date.now()
      while (testSendLog.length && now - testSendLog[0] > 60_000) testSendLog.shift()
      if (testSendLog.length >= 10) {
        return mockError(429, 'TOO_MANY_REQUESTS', 'Можно принять не более 10 тестовых писем за 60 секунд')
      }
      testSendLog.push(now)

      const testMessageId = uuid()
      mockTestMessages.set(testMessageId, {
        campaignId: campaign.id,
        acceptedAtMs: now,
        acceptedAt: new Date(now).toISOString(),
      })

      return HttpResponse.json(
        { testMessageId, status: 'QUEUED' } satisfies TestSendResponse,
        { status: 202 },
      )
    },
  ),

  // GET /campaigns/{campaignId}/test-messages/{testMessageId} — статус и трекинг тестового письма
  http.get<CampaignParams & { testMessageId: string }>(
    url(ENDPOINTS.CAMPAIGN_TEST_MESSAGE(':campaignId', ':testMessageId')),
    ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized

      const campaign = findCampaign(params.campaignId)
      const stored = mockTestMessages.get(params.testMessageId)
      if (!campaign || !stored || stored.campaignId !== campaign.id) {
        return mockError(404, 'TEST_MESSAGE_NOT_FOUND', 'Тестовое письмо не найдено')
      }

      const elapsed = Date.now() - stored.acceptedAtMs
      const isSent = elapsed >= 2000
      const isOpened = elapsed >= 5000
      const isClicked = elapsed >= 8000

      return HttpResponse.json({
        testMessageId: params.testMessageId,
        campaignId: campaign.id,
        status: isSent ? 'SENT' : 'QUEUED',
        errorCode: null,
        acceptedAt: stored.acceptedAt,
        finishedAt: isSent ? new Date(stored.acceptedAtMs + 2000).toISOString() : null,
        tracking: {
          enabled: true,
          opened: isOpened,
          clicked: isClicked,
          firstOpenedAt: isOpened ? new Date(stored.acceptedAtMs + 5000).toISOString() : null,
          firstClickedAt: isClicked ? new Date(stored.acceptedAtMs + 8000).toISOString() : null,
          lastSyncedAt: isSent ? nowIso() : null,
        },
      } satisfies TestMessageStatus)
    },
  ),
]
