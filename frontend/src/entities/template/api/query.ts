import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { templatesApi } from './api'
import type { Template, TemplateCreate, TemplateScope, TemplateUpdate } from '../model/types'

const listKey = ['templates', 'list'] as const
const detailKey = (id: number) => ['templates', 'detail', id] as const

export const useTemplates = (projectId: number, scope: TemplateScope) => useQuery({
  queryKey: [...listKey, projectId, scope],
  queryFn: ({ signal }) => templatesApi.list(projectId, scope, signal),
})

export const useTemplate = (id: number) => useQuery({
  queryKey: detailKey(id),
  queryFn: ({ signal }) => templatesApi.get(id, signal),
  enabled: Number.isSafeInteger(id) && id > 0,
})

function useCacheTemplate() {
  const queryClient = useQueryClient()
  return (template: Template) => {
    queryClient.setQueryData(detailKey(template.id), template)
    return queryClient.invalidateQueries({ queryKey: listKey })
  }
}

export const useCreateTemplate = (projectId: number) => useMutation({
  mutationFn: (payload: TemplateCreate) => templatesApi.create(projectId, payload),
  onSuccess: useCacheTemplate(),
})

export const useUpdateTemplate = (id: number) => useMutation({
  mutationFn: (payload: TemplateUpdate) => templatesApi.update(id, payload),
  onSuccess: useCacheTemplate(),
})

export const useSetTemplateVisibility = (id: number) => useMutation({
  mutationFn: (isPublic: boolean) => templatesApi.setVisibility(id, isPublic),
  onSuccess: useCacheTemplate(),
})

export const useDeleteTemplate = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => templatesApi.remove(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: detailKey(id) })
      return queryClient.invalidateQueries({ queryKey: listKey })
    },
  })
}
