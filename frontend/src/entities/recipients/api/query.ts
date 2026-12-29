import {keepPreviousData, useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {ApiError} from '@/shared/api'
import {PAGE_SIZE, recipientsApi} from './api'
import {recipientsKeys} from './queryKeys'
import type {CreateGroupRequest, EmployeeFilters, PreviewItemsPage, PreviewKind, RecipientSelection} from '../model/types'

export const useDepartments = (projectId: number) =>
  useQuery({
    queryKey: recipientsKeys.departments(projectId),
    queryFn: () => recipientsApi.getDepartments(projectId),
    enabled: Number.isFinite(projectId),
    staleTime: 5 * 60_000,   // оргструктура меняется редко
  })

export {PAGE_SIZE}

export const useGroups = (projectId: number, q: string, page: number) =>
  useQuery({
    queryKey: recipientsKeys.groups(projectId, q, page),
    queryFn: () => recipientsApi.getGroups(projectId, {
      q: q || undefined,
      page,
      size: PAGE_SIZE,
    }),
    enabled: Number.isFinite(projectId),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })

export const useCreateGroup = (projectId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateGroupRequest) => recipientsApi.createGroup(projectId, payload),
    onSuccess: () => queryClient.invalidateQueries({queryKey: recipientsKeys.groupsByProject(projectId)}),
  })
}

export const useDeleteGroup = (projectId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (groupId: number) => recipientsApi.deleteGroup(projectId, groupId),
    onSuccess: () => queryClient.invalidateQueries({queryKey: recipientsKeys.groupsByProject(projectId)}),
  })
}

export const useEmployees = (projectId: number, filters: EmployeeFilters, page: number, enabled = true) =>
  useQuery({
    queryKey: recipientsKeys.employees(projectId, filters, page),
    queryFn: () => recipientsApi.getEmployees(projectId, {...filters, page, size: PAGE_SIZE}),
    enabled: enabled && Number.isFinite(projectId),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })

export const useCityOptions = (projectId: number) =>
  useQuery({
    queryKey: recipientsKeys.cityOptions(projectId),
    queryFn: ({signal}) => recipientsApi.getCityOptions(projectId, signal),
    enabled: Number.isFinite(projectId),
    staleTime: 5 * 60_000,
  })

export const useRecipients = (campaignId: number) =>
  useQuery({
    queryKey: recipientsKeys.selection(campaignId),
    queryFn: () => recipientsApi.getRecipients(campaignId),
    enabled: Number.isFinite(campaignId),
    refetchOnWindowFocus: false,
  })

type SaveRecipientsVariables = RecipientSelection | { selection: RecipientSelection; includeEmptyEmails?: boolean }

export const useSaveRecipients = (campaignId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (variables: SaveRecipientsVariables) =>
      'selection' in variables
        ? recipientsApi.saveRecipients(campaignId, variables.selection, variables.includeEmptyEmails)
        : recipientsApi.saveRecipients(campaignId, variables),
    onSuccess: (data) => queryClient.setQueryData(recipientsKeys.selection(campaignId), data),
  })
}

export const useRecipientPreview = (campaignId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (selection: RecipientSelection) => recipientsApi.previewRecipients(campaignId, selection),
    onSuccess: (preview) => {
      const seed = <K extends PreviewKind>(kind: K, items: PreviewItemsPage<K>['items'], total: number) =>
        queryClient.setQueryData<PreviewItemsPage<K>>(
          recipientsKeys.previewItems(campaignId, preview.previewId, kind, 0),
          {previewId: preview.previewId, campaignId, kind, items, page: 0, size: PAGE_SIZE, totalElements: total},
        )
      if (!preview.acceptedTruncated) seed('accepted', preview.accepted, preview.acceptedCount)
      if (!preview.rejectedTruncated) seed('rejected', preview.rejected, preview.rejectedCount)
    },
  })
}

export const isPreviewGone = (error: unknown) =>
  error instanceof ApiError && (error.status === 404 || error.status === 409 || error.status === 410)

export const usePreviewItems = <K extends PreviewKind>(
  campaignId: number,
  previewId: string | undefined,
  kind: K,
  page: number,
) =>
  useQuery({
    queryKey: recipientsKeys.previewItems(campaignId, previewId ?? '', kind, page),
    queryFn: () => recipientsApi.getPreviewItems(campaignId, previewId!, kind, page),
    enabled: Boolean(previewId),
    staleTime: Infinity,
    placeholderData: keepPreviousData,
    retry: (count, error) => !isPreviewGone(error) && count < 2,
  })
