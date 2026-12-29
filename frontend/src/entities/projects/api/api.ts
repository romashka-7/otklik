import type {CreateProjectRequest, Project, UpdateProjectRequest} from "@/entities/projects/api/types.ts";
import {api, type PageResponse, type PaginationParams} from "@/shared/api";
import {ENDPOINTS} from "@/shared/config";

export const projectsApi = {
  async getProjects(params?: PaginationParams, signal?: AbortSignal) {
    const { data } = await api.get<PageResponse<Project>>(ENDPOINTS.PROJECTS, { params, signal });
    return data;
  },

  async getProject(projectId: number, signal?: AbortSignal) {
    const { data } = await api.get<Project>(ENDPOINTS.PROJECT(projectId), { signal })
    return data
  },

  async getProjectOptions(signal?: AbortSignal) {
    const size = 100
    const first = await projectsApi.getProjects({ page: 0, size }, signal)
    const items = [...first.items]
    for (let page = 1; page * size < first.totalElements; page += 1) {
      const result = await projectsApi.getProjects({ page, size }, signal)
      items.push(...result.items)
    }
    return items
  },

  async createProject(payload: CreateProjectRequest) {
    const { data } = await api.post<Project>(ENDPOINTS.PROJECTS, payload)
    return data
  },

  async updateProject(projectId: number, payload: UpdateProjectRequest) {
    const { data } = await api.patch<Project>(ENDPOINTS.PROJECT(projectId), payload)
    return data
  },

  async deleteProject(projectId: number) {
    await api.delete(ENDPOINTS.PROJECT(projectId))
  },
}
