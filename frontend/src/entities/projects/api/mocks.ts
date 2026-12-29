import {http, HttpResponse} from 'msw'
import type {CreateProjectRequest, Project, UpdateProjectRequest} from "@/entities/projects/api/types.ts";
import {ENDPOINTS} from "@/shared/config";
import {mockError, mockUrl as url, paginate, requireAuth} from "@/shared/api/mock-utils.ts";

// In-memory «база»: живёт до перезагрузки страницы. Экспортируется для моков кампаний (проверка 404 по projectId)
export const mockProjects: Project[] = [
  { id: 1, name: 'HR-рассылки', description: 'Новости и опросы сотрудников' },
  { id: 2, name: 'ИТ-новости', description: 'Новости ИТ-отдела' },
  { id: 3, name: 'Обучение', description: 'Курсы, вебинары и напоминания об обучении' },
  { id: 4, name: 'Корпоративные события', description: 'Праздники, встречи и тимбилдинги' },
]

let nextProjectId = mockProjects.length + 1

export const projectsHandlers = [
  // GET /projects — список проектов (с пагинацией)
  http.get(url(ENDPOINTS.PROJECTS), ({ request }) => {
    return requireAuth(request) ?? HttpResponse.json(paginate(mockProjects, request))
  }),
  http.get(url(ENDPOINTS.PROJECT(':projectId')), ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized
    const project = mockProjects.find(({ id }) => id === Number(params.projectId))
    return project ? HttpResponse.json(project) : mockError(404, 'PROJECT_NOT_FOUND', 'Проект не найден')
  }),

  // POST /projects — создать проект
  http.post<never, CreateProjectRequest>(url(ENDPOINTS.PROJECTS), async ({ request }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const { name, description } = await request.json()

    if (!name?.trim()) {
      return mockError(400, 'VALIDATION_ERROR', 'Название проекта не должно быть пустым')
    }

    const project: Project = {
      id: nextProjectId++,
      name: name.trim(),
      description: description?.trim() ?? '',
    }
    mockProjects.push(project)

    return HttpResponse.json(project, { status: 201 })
  }),

  // PATCH /projects/{projectId} — изменить название или описание
  http.patch<{ projectId: string }, UpdateProjectRequest>(url(ENDPOINTS.PROJECT(':projectId')), async ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const project = mockProjects.find(({ id }) => id === Number(params.projectId))
    if (!project) return mockError(404, 'PROJECT_NOT_FOUND', 'Проект не найден')

    const body = await request.json()
    if (body.name !== undefined) {
      if (!body.name.trim()) {
        return mockError(400, 'VALIDATION_ERROR', 'Название проекта не должно быть пустым')
      }
      project.name = body.name.trim()
    }
    if ('description' in body) {
      project.description = body.description === null ? null : (body.description?.trim() ?? null)
    }

    return HttpResponse.json(project)
  }),

  // DELETE /projects/{projectId} — мягко удалить проект
  http.delete<{ projectId: string }>(url(ENDPOINTS.PROJECT(':projectId')), ({ request, params }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const index = mockProjects.findIndex(({ id }) => id === Number(params.projectId))
    if (index === -1) return mockError(404, 'PROJECT_NOT_FOUND', 'Проект не найден')

    mockProjects.splice(index, 1)
    return new HttpResponse(null, { status: 204 })
  }),
]
