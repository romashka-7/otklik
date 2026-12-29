import {api, type PageResponse} from '@/shared/api'
import {ENDPOINTS} from '@/shared/config'
import type {
  CreateGroupRequest,
  Department,
  Employee,
  EmployeeFilters,
  FilterOption,
  Group,
  PreviewItemsPage,
  PreviewKind,
  RecipientPreview,
  RecipientSelection,
  RecipientsResponse,
} from '../model/types'

import {normalizeSelection} from '../model/selectionReducer'

export const PAGE_SIZE = 20

const serializeSelection = (selection: RecipientSelection, includeEmptyEmails = false) => ({
  employeeIds: selection.employeeIds,
  departmentIds: selection.departmentIds,
  groupIds: selection.groupIds,
  includeChildDepartments: selection.includeChildDepartments,
  filters: {
    city: selection.filters.city,
    ...(selection.filters.gender ? {gender: selection.filters.gender} : {}),
  },
  ...(selection.employeeEmails.length > 0 || includeEmptyEmails
    ? {employeeEmails: selection.employeeEmails}
    : {}),
})

export const recipientsApi = {
  async getDepartments(projectId: number) {
    const {data} = await api.get<Department[]>(ENDPOINTS.DEPARTMENTS(projectId))
    return data
  },

  async getGroups(projectId: number, params: {q?: string; page: number; size: number}) {
    const {data} = await api.get<PageResponse<Group>>(ENDPOINTS.GROUPS(projectId), {params})
    return data
  },

  async createGroup(projectId: number, payload: CreateGroupRequest) {
    const {data} = await api.post<Group>(ENDPOINTS.GROUPS(projectId), payload)
    return data
  },

  async deleteGroup(projectId: number, groupId: number) {
    await api.delete(ENDPOINTS.GROUP(projectId, groupId))
  },

  async getEmployees(projectId: number, params: EmployeeFilters & {page: number; size: number}) {
    const {data} = await api.get<PageResponse<Employee>>(ENDPOINTS.EMPLOYEES(projectId), {params})
    return data
  },

  async getCityOptions(projectId: number, signal?: AbortSignal) {
    const loadPage = async (page: number) => {
      const {data} = await api.get<PageResponse<FilterOption>>(
        ENDPOINTS.RECIPIENT_FILTER_OPTIONS(projectId),
        {params: {page, size: 100}, signal},
      )
      return data
    }
    const firstPage = await loadPage(0)
    const cities = [...firstPage.items]
    const pageCount = Math.ceil(firstPage.totalElements / firstPage.size)
    for (let page = 1; page < pageCount; page += 1) {
      cities.push(...(await loadPage(page)).items)
    }
    return cities
  },

  async getRecipients(campaignId: number) {
    const {data} = await api.get<RecipientsResponse>(ENDPOINTS.CAMPAIGN_RECIPIENTS(campaignId))
    return {...data, selection: normalizeSelection(data.selection)}
  },

  async previewRecipients(campaignId: number, selection: RecipientSelection, sampleSize = PAGE_SIZE) {
    const {data} = await api.post<RecipientPreview>(
      ENDPOINTS.RECIPIENTS_PREVIEW(campaignId),
      {...serializeSelection(selection), sampleSize},
    )
    return data
  },

  async getPreviewItems<K extends PreviewKind>(campaignId: number, previewId: string, kind: K, page: number) {
    const {data} = await api.get<PreviewItemsPage<K>>(
      ENDPOINTS.RECIPIENT_PREVIEW_ITEMS(campaignId, previewId),
      {params: {kind, page, size: PAGE_SIZE}},
    )
    return data
  },

  async saveRecipients(campaignId: number, selection: RecipientSelection, includeEmptyEmails = false) {
    const {data} = await api.put<RecipientsResponse>(
      ENDPOINTS.CAMPAIGN_RECIPIENTS(campaignId),
      serializeSelection(selection, includeEmptyEmails),
    )
    return {...data, selection: normalizeSelection(data.selection)}
  },
}
