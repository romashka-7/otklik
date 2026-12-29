import type {PaginationParams} from "@/shared/api";

export const projectKeys = {
  all: ['projects'] as const,
  lists: () => [...projectKeys.all, 'list'] as const,
  list: (params?: PaginationParams) => [...projectKeys.lists(), params ?? {}] as const,
  options: () => [...projectKeys.lists(), 'options'] as const,
  detail: (projectId?: number) => [...projectKeys.all, 'detail', projectId] as const,
}
