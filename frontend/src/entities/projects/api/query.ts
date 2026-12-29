import {keepPreviousData, useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import type {PaginationParams} from "@/shared/api";
import type {UpdateProjectRequest} from "./types.ts";
import {projectKeys} from "./queryKeys.ts";
import {projectsApi} from "./api.ts";

export const useProjects = (params?: PaginationParams) => {
  return useQuery({
    queryKey: projectKeys.list(params),
    queryFn: ({ signal }) => projectsApi.getProjects(params, signal),
    placeholderData: keepPreviousData,
  })
}

export const useCreateProject = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: projectsApi.createProject,
    onSuccess: (project) => {
      queryClient.setQueryData(projectKeys.detail(project.id), project)
      return queryClient.invalidateQueries({
        queryKey: projectKeys.lists()
      })
    }
  })
}

export const useProject = (projectId?: number) => {
  return useQuery({
    queryKey: projectKeys.detail(projectId),
    queryFn: ({ signal }) => projectsApi.getProject(projectId!, signal),
    enabled: projectId !== undefined && Number.isSafeInteger(projectId) && projectId > 0,
  })
}

export function useProjectOptions() {
  return useQuery({
    queryKey: projectKeys.options(),
    queryFn: ({ signal }) => projectsApi.getProjectOptions(signal),
  })
}

export const useUpdateProject = (projectId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateProjectRequest) => projectsApi.updateProject(projectId, payload),
    onSuccess: (project) => {
      queryClient.setQueryData(projectKeys.detail(project.id), project)
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: projectKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: projectKeys.options() }),
      ])
    },
  })
}

export const useDeleteProject = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (projectId: number) => projectsApi.deleteProject(projectId),
    onSuccess: (_data, projectId) => {
      queryClient.removeQueries({ queryKey: projectKeys.detail(projectId) })
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: projectKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: projectKeys.options() }),
      ])
    },
  })
}
