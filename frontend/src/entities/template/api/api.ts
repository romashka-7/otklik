import { api } from '@/shared/api'
import { ENDPOINTS } from '@/shared/config'
import type { Template, TemplateCreate, TemplateScope, TemplateSummary, TemplateUpdate } from '../model/types'

export const templatesApi = {
  async list(projectId: number, scope: TemplateScope, signal?: AbortSignal) {
    const { data } = await api.get<TemplateSummary[]>(ENDPOINTS.PROJECT_TEMPLATES(projectId), { params: { scope }, signal })
    return data
  },
  async get(id: number, signal?: AbortSignal) {
    const { data } = await api.get<Template>(ENDPOINTS.TEMPLATE(id), { signal })
    return data
  },
  async create(projectId: number, payload: TemplateCreate) {
    const { data } = await api.post<Template>(ENDPOINTS.PROJECT_TEMPLATES(projectId), payload)
    return data
  },
  async update(id: number, payload: TemplateUpdate) {
    const { data } = await api.put<Template>(ENDPOINTS.TEMPLATE(id), payload)
    return data
  },
  async setVisibility(id: number, isPublic: boolean) {
    const { data } = await api.patch<Template>(ENDPOINTS.TEMPLATE_VISIBILITY(id), { isPublic })
    return data
  },
  async remove(id: number) {
    await api.delete(ENDPOINTS.TEMPLATE(id))
  },
}
