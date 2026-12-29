import { http, HttpResponse } from 'msw'
import { mockProjects } from '@/entities/projects/api/mocks'
import { mockError, mockUrl, nowIso, requireAuth } from '@/shared/api/mock-utils'
import { ENDPOINTS } from '@/shared/config'
import type { Template, TemplateCreate, TemplateUpdate } from '../model/types'

const initial = [
  { id: 1, projectId: 1, name: 'Приглашение на мероприятие', isPublic: true },
  { id: 2, projectId: 1, name: 'Новости месяца', isPublic: false },
  { id: 3, projectId: 1, name: 'Опрос сотрудников', isPublic: true },
  { id: 4, projectId: 1, name: 'Поздравление с днём рождения', isPublic: false },
  { id: 5, projectId: 2, name: 'Опрос удовлетворённости', isPublic: true },
  { id: 6, projectId: 3, name: 'Анонс обучения', isPublic: true },
]

const templates: Template[] = initial.map((item) => ({
  ...item,
  htmlBody: `<h1>${item.name}</h1><p>Здравствуйте, {{имя}}!</p>`,
  editorState: null,
  createdBy: 1,
  createdAt: '2026-11-02T10:00:00Z',
  updatedAt: `2026-11-${String(20 - item.id * 2).padStart(2, '0')}T10:00:00Z`,
}))
let nextId = templates.length + 1

const projectExists = (id: number) => mockProjects.some((project) => project.id === id)
const find = (id: string | readonly string[] | undefined) => templates.find((template) => template.id === Number(id))
const notFound = () => mockError(404, 'TEMPLATE_NOT_FOUND', 'Шаблон не найден')
const invalid = () => mockError(400, 'VALIDATION_ERROR', 'Проверьте поля шаблона')
const validContent = (body: TemplateUpdate) => Boolean(body.name?.trim() && body.name.length <= 255 && typeof body.htmlBody === 'string')

export const templatesHandlers = [
  http.get(mockUrl(ENDPOINTS.PROJECT_TEMPLATES(':projectId')), ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized
    const projectId = Number(params.projectId)
    if (!projectExists(projectId)) return mockError(404, 'PROJECT_NOT_FOUND', 'Проект не найден')
    const scope = new URL(request.url).searchParams.get('scope') ?? 'all'
    if (!['own', 'all', 'public'].includes(scope)) return mockError(400, 'INVALID_PARAMETER', 'Недопустимый фильтр')
    const summaries = templates
      .filter((template) => template.projectId === projectId ? scope !== 'public' : scope !== 'own' && template.isPublic)
      .map(({ id, projectId, name, isPublic, updatedAt, createdAt, createdBy }) => ({
        id, projectId, name, isPublic, updatedAt, createdAt, createdBy,
      }))
    return HttpResponse.json(summaries)
  }),
  http.get(mockUrl(ENDPOINTS.TEMPLATE(':templateId')), ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized
    const template = find(params.templateId)
    return template ? HttpResponse.json(template) : notFound()
  }),
  http.post<{ projectId: string }, TemplateCreate>(mockUrl(ENDPOINTS.PROJECT_TEMPLATES(':projectId')), async ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized
    const projectId = Number(params.projectId)
    if (!projectExists(projectId)) return mockError(404, 'PROJECT_NOT_FOUND', 'Проект не найден')
    const body = await request.json()
    if (!validContent(body) || typeof body.isPublic !== 'boolean') return invalid()
    const now = nowIso()
    const template: Template = { ...body, id: nextId++, projectId, createdBy: 1, createdAt: now, updatedAt: now }
    templates.push(template)
    return HttpResponse.json(template, { status: 201 })
  }),
  http.put<{ templateId: string }, TemplateUpdate>(mockUrl(ENDPOINTS.TEMPLATE(':templateId')), async ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized
    const template = find(params.templateId)
    if (!template) return notFound()
    const body = await request.json()
    if (!validContent(body)) return invalid()
    Object.assign(template, { name: body.name, htmlBody: body.htmlBody, editorState: body.editorState ?? null, updatedAt: nowIso() })
    return HttpResponse.json(template)
  }),
  http.patch<{ templateId: string }, { isPublic: boolean }>(mockUrl(ENDPOINTS.TEMPLATE_VISIBILITY(':templateId')), async ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized
    const template = find(params.templateId)
    if (!template) return notFound()
    const { isPublic } = await request.json()
    if (typeof isPublic !== 'boolean') return invalid()
    Object.assign(template, { isPublic, updatedAt: nowIso() })
    return HttpResponse.json(template)
  }),
  http.delete<{ templateId: string }>(mockUrl(ENDPOINTS.TEMPLATE(':templateId')), ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized
    const index = templates.findIndex((template) => template.id === Number(params.templateId))
    if (index === -1) return notFound()
    templates.splice(index, 1)
    return new HttpResponse(null, { status: 204 })
  }),
]
