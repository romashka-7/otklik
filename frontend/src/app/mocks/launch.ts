import {delay, http, HttpResponse} from 'msw'
import {ENDPOINTS} from '@/shared/config'
import {uuid} from '@/shared/lib/uuid'
import {mockError, mockUrl as url, nowIso, paginate, requireAuth} from '@/shared/api/mock-utils.ts'
// Слой app может собирать моки разных сущностей: запуск зависит и от кампании, и от адресатов
import {mockCampaigns} from '@/entities/campaigns/api/mocks.ts'
import {mockProjects} from '@/entities/projects/api/mocks.ts'
import {getSavedSelection, resolveRecipients} from '@/entities/recipients/api/mocks.ts'
import type {
  PreviewAccepted,
  PreviewRejected,
  RecipientPreview,
  RecipientSelection,
  RejectionCode,
} from '@/entities/recipients/model/types.ts'
import type {
  CampaignReminder,
  CreateReminderRequest,
  Dispatch,
  DispatchAccepted,
  DispatchPreview,
  DispatchPreviewRequest,
  DispatchWarning,
  ScheduleMode,
  ScheduleRequest,
  SeriesCancellation,
} from '@/entities/dispatch/model/types.ts'
import type {CampaignReportItem, CampaignStatistics, OpeningDynamics} from '@/entities/campaigns/model/types.ts'

const PREVIEW_TTL_MS = 2 * 60_000

type CampaignParams = {campaignId: string}

const previews = new Map<string, {campaignId: number, expiresAt: number, accepted: PreviewAccepted[], rejected: PreviewRejected[]}>()

interface MockDispatch {
  dispatchId: string
  campaignId: number
  total: number
  startedAt: number
  scheduledAt?: string
  scheduleMode?: ScheduleMode
}
const dispatches = new Map<string, MockDispatch>()
const dispatchByKey = new Map<string, MockDispatch>()
const scheduleByKey = new Map<string, {payloadHash: string, dispatch: MockDispatch}>()
const remindersByParent = new Map<number, CampaignReminder[]>()
const reminderByKey = new Map<string, {payloadHash: string, reminder: CampaignReminder}>()
let nextReminderCampaignId = 1000

const findCampaign = (id: string) => mockCampaigns.find(c => c.id === Number(id))
const campaignNotFound = () => mockError(404, 'CAMPAIGN_NOT_FOUND', 'Кампания не найдена')

/** Прогресс считается от времени старта: 1,5 с в очереди, потом ~12 с отправки; каждое 15-е письмо — ошибка */
const progress = (d: MockDispatch): Dispatch => {
  if (d.scheduledAt && Date.parse(d.scheduledAt) > Date.now()) {
    return {
      dispatchId: d.dispatchId,
      campaignId: d.campaignId,
      status: 'SCHEDULED',
      total: d.total,
      scheduledAt: d.scheduledAt,
      scheduleMode: d.scheduleMode,
      scheduled: d.total,
      queued: 0,
      sending: 0,
      sent: 0,
      failed: 0,
      unknown: 0,
      cancelled: 0,
    }
  }
  const elapsed = Date.now() - d.startedAt
  const base = {
    dispatchId: d.dispatchId,
    campaignId: d.campaignId,
    total: d.total,
    unknown: 0,
    cancelled: 0,
    scheduleMode: d.scheduleMode,
  }
  if (elapsed < 1500) return {...base, status: 'QUEUED', queued: d.total, sending: 0, sent: 0, failed: 0}

  const perSecond = Math.max(2, d.total / 12)
  const processed = Math.min(d.total, Math.floor(((elapsed - 1500) / 1000) * perSecond))
  const sending = Math.min(d.total - processed, Math.ceil(perSecond))
  let failed = 0
  for (let i = 0; i < processed; i++) if (i % 15 === 7) failed++

  return {
    ...base,
    status: processed >= d.total ? 'COMPLETED' : 'SENDING',
    queued: d.total - processed - sending,
    sending,
    sent: processed - failed,
    failed,
  }
}

const accepted202 = (d: MockDispatch) =>
  HttpResponse.json(
    {
      dispatchId: d.dispatchId,
      campaignId: d.campaignId,
      status: d.scheduledAt ? 'SCHEDULED' : 'QUEUED',
      recipientCount: d.total,
      ...(d.scheduledAt ? {scheduledAt: d.scheduledAt} : {}),
      ...(d.scheduleMode ? {scheduleMode: d.scheduleMode} : {}),
    } satisfies DispatchAccepted,
    {status: 202},
  )

export const launchHandlers = [
  // POST /campaigns/{id}/recipients/preview — §2.2 + §8.1
  http.post<CampaignParams, RecipientSelection & {sampleSize?: number}>(
    url(ENDPOINTS.RECIPIENTS_PREVIEW(':campaignId')),
    async ({request, params}) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized

      const campaign = findCampaign(params.campaignId)
      if (!campaign) return campaignNotFound()
      if (campaign.status !== 'DRAFT') {
        return mockError(409, 'CAMPAIGN_NOT_EDITABLE', 'Расчёт доступен только для черновика')
      }

      const body = await request.json()
      const sampleSize = Math.min(Math.max(body.sampleSize ?? 20, 1), 100)
      await delay(700)

      const resolved = resolveRecipients(body)
      if ('error' in resolved) {
        return resolved.error === 'INVALID_EMPLOYEE_EMAIL'
          ? mockError(400, 'INVALID_EMPLOYEE_EMAIL', 'Некорректный формат email среди введённых адресов')
          : mockError(400, 'INVALID_RECIPIENT_SELECTION', 'Группа или подразделение недоступны проекту')
      }

      const counts = new Map<RejectionCode, number>()
      resolved.rejected.forEach(r => counts.set(r.code, (counts.get(r.code) ?? 0) + 1))

      const now = Date.now()
      const previewId = uuid()
      previews.set(previewId, {campaignId: campaign.id, expiresAt: now + PREVIEW_TTL_MS, ...resolved})

      return HttpResponse.json({
        campaignId: campaign.id,
        previewId,
        calculatedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + PREVIEW_TTL_MS).toISOString(),
        candidateCount: resolved.accepted.length + resolved.rejected.length,
        acceptedCount: resolved.accepted.length,
        rejectedCount: resolved.rejected.length,
        accepted: resolved.accepted.slice(0, sampleSize),
        rejected: resolved.rejected.slice(0, sampleSize),
        rejectionSummary: [...counts].map(([code, count]) => ({code, count})).sort((a, b) => b.count - a.count),
        acceptedTruncated: resolved.accepted.length > sampleSize,
        rejectedTruncated: resolved.rejected.length > sampleSize,
      } satisfies RecipientPreview)
    },
  ),

  // GET /campaigns/{id}/recipient-previews/{previewId}/items — §8.2
  http.get<CampaignParams & {previewId: string}>(
    url(ENDPOINTS.RECIPIENT_PREVIEW_ITEMS(':campaignId', ':previewId')),
    async ({request, params}) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized

      const kind = new URL(request.url).searchParams.get('kind')
      if (kind !== 'accepted' && kind !== 'rejected') {
        return mockError(400, 'INVALID_PARAMETER', 'kind должен быть accepted или rejected')
      }

      const stored = previews.get(params.previewId)
      if (!stored || stored.campaignId !== Number(params.campaignId)) {
        return mockError(404, 'RECIPIENT_PREVIEW_NOT_FOUND', 'Результат расчёта не найден')
      }
      if (Date.now() > stored.expiresAt) {
        return mockError(410, 'RECIPIENT_PREVIEW_EXPIRED', 'Результат расчёта устарел. Выполните расчёт заново')
      }

      await delay(300)
      return HttpResponse.json({
        previewId: params.previewId,
        campaignId: stored.campaignId,
        kind,
        ...paginate<PreviewAccepted | PreviewRejected>(stored[kind], request),
      })
    },
  ),

  // POST /campaigns/{id}/send — §3.1
  http.post<CampaignParams>(url(ENDPOINTS.CAMPAIGNS_SEND(':campaignId')), async ({request, params}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const campaign = findCampaign(params.campaignId)
    if (!campaign) return campaignNotFound()

    const key = request.headers.get('Idempotency-Key')
    if (!key) return mockError(400, 'VALIDATION_ERROR', 'Нужен заголовок Idempotency-Key')

    // Повтор того же намерения — прежний запуск, даже если кампания уже не черновик
    const repeated = dispatchByKey.get(key)
    if (repeated) {
      return repeated.campaignId === campaign.id
        ? accepted202(repeated)
        : mockError(409, 'IDEMPOTENCY_CONFLICT', 'Ключ уже использован для другого запуска')
    }

    if (campaign.status !== 'DRAFT') {
      return mockError(409, 'CAMPAIGN_NOT_EDITABLE', 'Рассылка уже запущена или больше не черновик')
    }
    if (campaign.senderId == null) return mockError(400, 'SENDER_REQUIRED', 'Не выбран отправитель')
    if (!campaign.subject.trim()) return mockError(400, 'SUBJECT_REQUIRED', 'Заполните тему письма')

    // Снимок получателей — по сохранённому выбору, проверки выполняются заново
    const resolved = resolveRecipients(getSavedSelection(campaign.id))
    if ('error' in resolved) {
      return resolved.error === 'INVALID_EMPLOYEE_EMAIL'
        ? mockError(400, 'INVALID_EMPLOYEE_EMAIL', 'Некорректный формат email среди введённых адресов')
        : mockError(400, 'INVALID_RECIPIENT_SELECTION', 'Группа или подразделение недоступны проекту')
    }
    if (resolved.accepted.length === 0) return mockError(400, 'RECIPIENTS_REQUIRED', 'Нет допустимых адресатов')

    const dispatch: MockDispatch = {
      dispatchId: uuid(),
      campaignId: campaign.id,
      total: resolved.accepted.length,
      startedAt: Date.now(),
    }
    // регистрируем до задержки: второй запрос с тем же ключом во время ожидания получит этот же запуск
    dispatches.set(dispatch.dispatchId, dispatch)
    dispatchByKey.set(key, dispatch)
    campaign.status = 'SENDING'
    campaign.updatedAt = nowIso()

    await delay(600)
    return accepted202(dispatch)
  }),

  // POST /campaigns/{id}/schedule — запланировать рассылку (FIXED / ACTIVITY / RECIPIENT_TZ)
  http.post<CampaignParams, ScheduleRequest>(url(ENDPOINTS.CAMPAIGNS_SCHEDULE(':campaignId')), async ({request, params}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const campaign = findCampaign(params.campaignId)
    if (!campaign) return campaignNotFound()

    const key = request.headers.get('Idempotency-Key')
    if (!key) return mockError(400, 'VALIDATION_ERROR', 'Нужен заголовок Idempotency-Key')

    const body = await request.json()
    const payloadHash = JSON.stringify({campaignId: campaign.id, body})
    const repeated = scheduleByKey.get(key)
    if (repeated) {
      return repeated.payloadHash === payloadHash
        ? accepted202(repeated.dispatch)
        : mockError(409, 'IDEMPOTENCY_CONFLICT', 'Ключ уже использован для другого расписания')
    }

    if (campaign.status !== 'DRAFT') {
      return mockError(409, 'CAMPAIGN_NOT_EDITABLE', 'Рассылка уже запущена или больше не черновик')
    }
    if (campaign.senderId == null) return mockError(400, 'SENDER_REQUIRED', 'Не выбран отправитель')
    if (!campaign.subject.trim()) return mockError(400, 'SUBJECT_REQUIRED', 'Заполните тему письма')

    let scheduleMode: ScheduleMode = 'FIXED'
    let scheduledAtIso: string

    if ('mode' in body) {
      if (campaign.sendMode !== 'INDIVIDUAL') {
        return mockError(400, 'UNSUPPORTED_SCHEDULE_MODE', 'Режим доступен только для индивидуальных писем')
      }
      scheduleMode = body.mode
      const timePart = body.mode === 'ACTIVITY' ? body.standardTime : body.localTime
      const parsedMs = Date.parse(`${body.sendDate}T${timePart}:00`)
      if (Number.isNaN(parsedMs) || (body.mode === 'RECIPIENT_TZ' && parsedMs <= Date.now())) {
        return mockError(400, 'INVALID_SCHEDULED_AT', 'Укажите дату и время в будущем')
      }
      scheduledAtIso = new Date(Math.max(parsedMs, Date.now() + 60_000)).toISOString()
    } else {
      const parsedMs = Date.parse(body.scheduledAt)
      if (Number.isNaN(parsedMs) || parsedMs <= Date.now()) {
        return mockError(400, 'INVALID_SCHEDULED_AT', 'Время отправки должно быть в будущем')
      }
      scheduledAtIso = new Date(parsedMs).toISOString()
    }

    const resolved = resolveRecipients(getSavedSelection(campaign.id))
    if ('error' in resolved) {
      return mockError(400, 'INVALID_RECIPIENT_SELECTION', 'Группа или подразделение недоступны проекту')
    }
    if (resolved.accepted.length === 0) return mockError(400, 'RECIPIENTS_REQUIRED', 'Нет допустимых адресатов')

    const dispatch: MockDispatch = {
      dispatchId: uuid(),
      campaignId: campaign.id,
      total: resolved.accepted.length,
      startedAt: Date.parse(scheduledAtIso),
      scheduledAt: scheduledAtIso,
      scheduleMode,
    }
    dispatches.set(dispatch.dispatchId, dispatch)
    scheduleByKey.set(key, {payloadHash, dispatch})
    campaign.status = 'SCHEDULED'
    campaign.updatedAt = nowIso()

    await delay(500)
    return accepted202(dispatch)
  }),

  // POST /campaigns/{id}/dispatch-preview — проверка загрузки очереди
  http.post<CampaignParams, DispatchPreviewRequest>(
    url(ENDPOINTS.CAMPAIGNS_DISPATCH_PREVIEW(':campaignId')),
    async ({request, params}) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized

      const campaign = findCampaign(params.campaignId)
      if (!campaign) return campaignNotFound()
      if (campaign.status !== 'DRAFT') {
        return mockError(409, 'CAMPAIGN_NOT_EDITABLE', 'Предпросмотр доступен только для черновика')
      }

      const body = await request.json()
      const resolved = resolveRecipients(getSavedSelection(campaign.id))
      if ('error' in resolved) {
        return mockError(400, 'INVALID_RECIPIENT_SELECTION', 'Некорректный выбор адресатов')
      }

      const recipientCount = resolved.accepted.length
      const priority = recipientCount < 100 ? 'HIGH' : 'LOW'
      const warnings: DispatchWarning[] = []
      const isImmediate = 'mode' in body && body.mode === 'IMMEDIATE'

      if (isImmediate && mockCampaigns.some(c => c.id !== campaign.id && c.status === 'SENDING')) {
        warnings.push({
          code: 'QUEUE_BUSY',
          message: 'Сейчас выполняется другая рассылка. Новая отправка встанет в очередь.',
        })
      } else if (!isImmediate && mockCampaigns.some(c => c.id !== campaign.id && c.status === 'SCHEDULED')) {
        warnings.push({
          code: 'SCHEDULE_OVERLAP',
          message: 'На близкое время уже запланирована рассылка. Отправка может занять больше времени.',
        })
      }

      let plannedStartAt: string | null = null
      if (isImmediate) {
        plannedStartAt = nowIso()
      } else if ('scheduledAt' in body) {
        plannedStartAt = new Date(body.scheduledAt).toISOString()
      } else if ('sendDate' in body) {
        const timePart = body.mode === 'ACTIVITY' ? body.standardTime : body.localTime
        plannedStartAt = new Date(`${body.sendDate}T${timePart}:00`).toISOString()
      }

      return HttpResponse.json({
        recipientCount,
        priority,
        plannedStartAt,
        estimatedFinishAt: plannedStartAt && recipientCount > 0
          ? new Date(Date.parse(plannedStartAt) + Math.max(60_000, recipientCount * 500)).toISOString()
          : null,
        warnings,
      } satisfies DispatchPreview)
    },
  ),

  // GET /dispatches/{id} — §3.2
  http.get<{dispatchId: string}>(url(ENDPOINTS.DISPATCH(':dispatchId')), ({request, params}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const stored = dispatches.get(params.dispatchId)
    if (!stored) return mockError(404, 'DISPATCH_NOT_FOUND', 'Запуск не найден')

    const state = progress(stored)
    const campaign = mockCampaigns.find(c => c.id === stored.campaignId)
    if (state.status === 'COMPLETED' && campaign?.status === 'SENDING') {
      campaign.status = 'SENT'
      campaign.updatedAt = nowIso()
    }
    return HttpResponse.json(state)
  }),

  // GET /campaigns/{id}/statistics — §4.1: нет событий — нули, не 404
  http.get<CampaignParams>(url(ENDPOINTS.CAMPAIGN_STATISTICS(':campaignId')), ({request, params}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const campaign = findCampaign(params.campaignId)
    if (!campaign) return campaignNotFound()

    const fromDispatches = [...dispatches.values()]
      .filter(d => d.campaignId === campaign.id)
      .reduce((sum, d) => sum + progress(d).sent, 0)
    const sent = fromDispatches > 0 ? fromDispatches : (campaign.status === 'SENT' || campaign.status === 'COMPLETED' ? 42 : 0)

    return HttpResponse.json({
      campaignId: campaign.id,
      sentMessages: sent,
      uniqueOpenedMessages: Math.round(sent * 0.62),
      uniqueClickedMessages: Math.round(sent * 0.23),
      lastSyncedAt: sent > 0 ? nowIso() : null,
    } satisfies CampaignStatistics)
  }),

  // GET /campaigns/{id}/statistics/opening-dynamics — скорость открытий за 15/30/60 мин
  http.get<CampaignParams>(url(ENDPOINTS.CAMPAIGN_OPENING_DYNAMICS(':campaignId')), ({request, params}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const campaign = findCampaign(params.campaignId)
    if (!campaign) return campaignNotFound()

    const matching = [...dispatches.values()].filter(d => d.campaignId === campaign.id)
    const fromDispatches = matching.reduce((sum, d) => sum + progress(d).sent, 0)
    const sent = fromDispatches > 0 ? fromDispatches : (campaign.status === 'SENT' || campaign.status === 'COMPLETED' ? 42 : 0)

    if (sent === 0) {
      return HttpResponse.json({
        campaignId: campaign.id,
        startedAt: null,
        asOf: nowIso(),
        sentMessages: 0,
        uniqueOpenedMessages: 0,
        points: [],
      } satisfies OpeningDynamics)
    }

    const uniqueOpened = Math.round(sent * 0.62)
    const startedMs = matching[0]?.startedAt ?? (Date.now() - 90 * 60_000)
    const elapsedMin = (Date.now() - startedMs) / 60_000

    return HttpResponse.json({
      campaignId: campaign.id,
      startedAt: new Date(startedMs).toISOString(),
      asOf: nowIso(),
      sentMessages: sent,
      uniqueOpenedMessages: uniqueOpened,
      points: [
        {minutes: 15, uniqueOpenedMessages: Math.round(uniqueOpened * 0.44), isComplete: elapsedMin >= 15},
        {minutes: 30, uniqueOpenedMessages: Math.round(uniqueOpened * 0.71), isComplete: elapsedMin >= 30},
        {minutes: 60, uniqueOpenedMessages: Math.round(uniqueOpened * 0.92), isComplete: elapsedMin >= 60},
      ],
    } satisfies OpeningDynamics)
  }),

  // GET /projects/{projectId}/reports/campaigns — сводный отчёт по рассылкам проекта
  http.get<{projectId: string}>(url(ENDPOINTS.PROJECT_CAMPAIGNS_REPORT(':projectId')), ({request, params}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const projectId = Number(params.projectId)
    if (!mockProjects.some(p => p.id === projectId)) return mockError(404, 'PROJECT_NOT_FOUND', 'Проект не найден')

    const searchParams = new URL(request.url).searchParams
    const campaignIdParam = searchParams.get('campaignId')
    const fromParam = searchParams.get('from')
    const toParam = searchParams.get('to')
    const fromMs = fromParam ? Date.parse(fromParam) : undefined
    const toMs = toParam ? Date.parse(toParam) : undefined

    const rows: CampaignReportItem[] = mockCampaigns
      .filter(c => c.projectId === projectId && c.status !== 'DRAFT')
      .filter(c => !campaignIdParam || c.id === Number(campaignIdParam))
      .map(c => {
        const fromDispatches = [...dispatches.values()]
          .filter(d => d.campaignId === c.id)
          .reduce((sum, d) => sum + progress(d).sent, 0)
        const sent = fromDispatches > 0 ? fromDispatches : (c.status === 'SENT' || c.status === 'COMPLETED' ? 42 : c.status === 'SENDING' ? 18 : 0)
        const failed = c.status === 'FAILED' ? 12 : 0
        const cancelled = c.status === 'CANCELLED' ? 15 : c.status === 'PARTIALLY_CANCELLED' ? 5 : 0
        const firstSentAt = c.status === 'FAILED' ? null : c.updatedAt
        return {
          campaignId: c.id,
          name: c.name,
          status: c.status,
          firstSentAt,
          reportAt: c.updatedAt,
          sentMessages: sent,
          failedMessages: failed,
          cancelledMessages: cancelled,
          uniqueOpenedMessages: Math.round(sent * 0.62),
          uniqueClickedMessages: Math.round(sent * 0.23),
        }
      })
      .filter(row => {
        if (fromMs === undefined || toMs === undefined) return true
        const reportMs = Date.parse(row.reportAt ?? row.firstSentAt ?? '')
        return !Number.isNaN(reportMs) && reportMs >= fromMs && reportMs < toMs
      })

    return HttpResponse.json(paginate(rows, request))
  }),

  // GET /projects/{projectId}/reports/campaigns/export — XLSX-заглушка
  http.get<{projectId: string}>(url(ENDPOINTS.PROJECT_CAMPAIGNS_REPORT_EXPORT(':projectId')), ({request}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    return new HttpResponse(new Blob(['mock-xlsx'], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }), {
      status: 200,
      headers: {
        'Content-Disposition': 'attachment; filename="campaigns-report.xlsx"',
      },
    })
  }),

  // DELETE /projects/{projectId} — мягко удалить проект
  http.delete<{projectId: string}>(url(ENDPOINTS.PROJECT(':projectId')), ({request, params}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const projectId = Number(params.projectId)
    const index = mockProjects.findIndex((p) => p.id === projectId)
    if (index === -1) return mockError(404, 'PROJECT_NOT_FOUND', 'Проект не найден')

    const hasActive = mockCampaigns.some(
      (c) =>
        c.projectId === projectId &&
        (c.status === 'SCHEDULED' || c.status === 'QUEUED' || c.status === 'SENDING' || c.status === 'CANCELLING'),
    )
    if (hasActive) {
      return mockError(
        409,
        'PROJECT_HAS_ACTIVE_DISPATCHES',
        'В проекте есть активные или запланированные рассылки. Сначала отмените их',
      )
    }

    mockProjects.splice(index, 1)
    return new HttpResponse(null, {status: 204})
  }),

  // GET /campaigns/{campaignId}/reminders — список напоминаний
  http.get<CampaignParams>(url(ENDPOINTS.CAMPAIGN_REMINDERS(':campaignId')), ({request, params}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const campaign = findCampaign(params.campaignId)
    if (!campaign) return campaignNotFound()

    const list = [...(remindersByParent.get(campaign.id) ?? [])]
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt) || a.campaignId - b.campaignId)
    return HttpResponse.json(list)
  }),

  // POST /campaigns/{campaignId}/reminders — создать и запланировать напоминание
  http.post<CampaignParams, CreateReminderRequest>(
    url(ENDPOINTS.CAMPAIGN_REMINDERS(':campaignId')),
    async ({request, params}) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized

      const campaign = findCampaign(params.campaignId)
      if (!campaign) return campaignNotFound()

      const key = request.headers.get('Idempotency-Key')
      if (!key) return mockError(400, 'VALIDATION_ERROR', 'Нужен заголовок Idempotency-Key')

      const body = await request.json()
      const name = body.name?.trim()
      const subject = body.subject?.trim()
      const htmlBody = body.htmlBody?.trim()
      const scheduledMs = Date.parse(body.scheduledAt)
      const audience = body.audience ?? 'ALL'

      if (!name || !subject || !htmlBody) {
        return mockError(400, 'VALIDATION_ERROR', 'Заполните название, тему и текст напоминания')
      }
      if (audience === 'NOT_OPENED' && campaign.sendMode !== 'INDIVIDUAL') {
        return mockError(400, 'REMINDER_AUDIENCE_UNSUPPORTED', 'Условие NOT_OPENED доступно только для индивидуальных рассылок')
      }
      if (Number.isNaN(scheduledMs) || scheduledMs <= Date.now()) {
        return mockError(400, 'INVALID_SCHEDULED_AT', 'Время отправки должно быть в будущем')
      }

      const normalizedScheduledAt = new Date(scheduledMs).toISOString()
      const payloadHash = JSON.stringify({
        parentCampaignId: campaign.id,
        name,
        subject,
        htmlBody: body.htmlBody,
        scheduledAt: normalizedScheduledAt,
        audience,
      })

      const repeated = reminderByKey.get(key)
      if (repeated) {
        return repeated.payloadHash === payloadHash
          ? HttpResponse.json(repeated.reminder, {status: 201})
          : mockError(409, 'IDEMPOTENCY_CONFLICT', 'Ключ уже использован с другими параметрами')
      }

      const reminderCampaignId = nextReminderCampaignId++
      const dispatchId = uuid()
      const reminder: CampaignReminder = {
        campaignId: reminderCampaignId,
        parentCampaignId: campaign.id,
        dispatchId,
        name,
        subject,
        status: 'SCHEDULED',
        scheduledAt: normalizedScheduledAt,
        audience,
      }

      const list = remindersByParent.get(campaign.id) ?? []
      list.push(reminder)
      remindersByParent.set(campaign.id, list)
      reminderByKey.set(key, {payloadHash, reminder})

      return HttpResponse.json(reminder, {status: 201})
    },
  ),

  // POST /campaigns/{campaignId}/series/cancel — отменить серию
  http.post<CampaignParams>(url(ENDPOINTS.CAMPAIGN_SERIES_CANCEL(':campaignId')), ({request, params}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const campaign = findCampaign(params.campaignId)
    if (!campaign) return campaignNotFound()

    const reminders = remindersByParent.get(campaign.id) ?? []
    const affectedDispatches: Dispatch[] = []

    for (const reminder of reminders) {
      if (reminder.status === 'SCHEDULED' || reminder.status === 'QUEUED' || reminder.status === 'SENDING') {
        reminder.status = 'CANCELLED'
        affectedDispatches.push({
          dispatchId: reminder.dispatchId,
          campaignId: reminder.campaignId,
          status: 'CANCELLED',
          total: 1,
          queued: 0,
          sending: 0,
          sent: 0,
          failed: 0,
          unknown: 0,
          cancelled: 1,
        })
      }
    }

    return HttpResponse.json({
      parentCampaignId: campaign.id,
      affectedDispatches,
    } satisfies SeriesCancellation)
  }),
]
