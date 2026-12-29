import {http, HttpResponse} from 'msw'
import type {CreateSenderRequest, Sender} from "@/entities/senders/model/types.ts";
import {mockProjects} from "@/entities/projects/api/mocks.ts";
import {ENDPOINTS} from "@/shared/config";
import {mockError, mockUrl as url, requireAuth} from "@/shared/api/mock-utils.ts";

// Экспортируется для моков кампаний: проверка senderId при сохранении и тестовой отправке
export const mockSenders: (Sender & { projectId: number })[] = [
  { id: 1, projectId: 1, email: 'hr@company.ru', displayName: 'HR-служба' },
  { id: 2, projectId: 1, email: 'news@company.ru', displayName: 'Новости компании' },
  { id: 3, projectId: 2, email: 'it@company.ru', displayName: 'ИТ-отдел' },
  // У проектов 3, 4 и новых отправителей нет — как на бэке до появления админки
]

let nextSenderId = mockSenders.length + 1
const isEmail = (value: string | undefined) =>
  !!value && value.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

export const sendersHandlers = [
  // GET /projects/{projectId}/senders — отправители проекта (без пагинации, массив)
  http.get<{ projectId: string }>(url(ENDPOINTS.PROJECTS_SENDERS(':projectId')), ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const projectId = Number(params.projectId)
    if (!mockProjects.some((p) => p.id === projectId)) {
      return mockError(404, 'PROJECT_NOT_FOUND', 'Проект не найден')
    }

    const senders: Sender[] = mockSenders
      .filter((s) => s.projectId === projectId)
      .map(({ id, email, displayName }) => ({ id, email, displayName }))

    return HttpResponse.json(senders)
  }),

  // POST /projects/{projectId}/senders — добавить отправителя
  http.post<{ projectId: string }, CreateSenderRequest>(
    url(ENDPOINTS.PROJECTS_SENDERS(':projectId')),
    async ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized

      const projectId = Number(params.projectId)
      if (!mockProjects.some((p) => p.id === projectId)) {
        return mockError(404, 'PROJECT_NOT_FOUND', 'Проект не найден')
      }

      const body = await request.json()
      const email = body.email?.trim()
      if (!isEmail(email)) {
        return mockError(400, 'VALIDATION_ERROR', 'Укажите корректный email до 255 символов')
      }

      const displayName = body.displayName === undefined || body.displayName === null
        ? null
        : body.displayName.trim() || null

      if (displayName && displayName.length > 255) {
        return mockError(400, 'VALIDATION_ERROR', 'Отображаемое имя не должно превышать 255 символов')
      }

      const normalized = email.toLowerCase()
      if (mockSenders.some((s) => s.projectId === projectId && s.email.toLowerCase() === normalized)) {
        return mockError(409, 'SENDER_EMAIL_CONFLICT', 'Такой email уже добавлен в этот проект')
      }

      const created: Sender & { projectId: number } = {
        id: nextSenderId++,
        projectId,
        email,
        displayName,
      }
      mockSenders.push(created)

      return HttpResponse.json(
        { id: created.id, email: created.email, displayName: created.displayName } satisfies Sender,
        { status: 201 },
      )
    },
  ),
]
