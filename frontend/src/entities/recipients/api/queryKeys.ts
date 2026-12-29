import type {EmployeeFilters, PreviewKind} from '../model/types'

export const recipientsKeys = {
  all: ['recipients'] as const,
  departments: (projectId: number) => [...recipientsKeys.all, 'departments', projectId] as const,
  groupsByProject: (projectId: number) => [...recipientsKeys.all, 'groups', projectId] as const,
  groups: (projectId: number, q: string, page: number) =>
    [...recipientsKeys.groupsByProject(projectId), q, page] as const,
  employees: (projectId: number, filters: EmployeeFilters, page: number) =>
    [...recipientsKeys.all, 'employees', projectId, filters, page] as const,
  cityOptions: (projectId: number) => [...recipientsKeys.all, 'city-options', projectId] as const,
  previewItems: (campaignId: number, previewId: string, kind: PreviewKind, page: number) =>
    [...recipientsKeys.all, 'preview-items', campaignId, previewId, kind, page] as const,
  selection: (campaignId: number) => [...recipientsKeys.all, 'selection', campaignId] as const,
}
