import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {campaignsKeys} from '@/entities/campaigns'
import {dispatchApi} from './api'
import {
  isDispatchActive,
  type CreateReminderRequest,
  type DispatchPreviewRequest,
  type ScheduleRequest,
} from '../model/types'
import {saveLastDispatch} from '../lib/lastDispatch'

export const dispatchKeys = {
  all: ['dispatch'] as const,
  detail: (dispatchId: string) => [...dispatchKeys.all, dispatchId] as const,
  reminders: (campaignId: number) => [...dispatchKeys.all, 'reminders', campaignId] as const,
  preview: (campaignId: number, payloadKey: string) => [...dispatchKeys.all, 'preview', campaignId, payloadKey] as const,
}

export const useSendCampaign = (campaignId: number) =>
  useMutation({
    mutationFn: (idempotencyKey: string) => dispatchApi.sendCampaign(campaignId, idempotencyKey),
    onSuccess: (accepted) => {
      saveLastDispatch(campaignId, {dispatchId: accepted.dispatchId, startedAt: new Date().toISOString()})
    },
  })

export const useScheduleCampaign = (campaignId: number) =>
  useMutation({
    mutationFn: ({idempotencyKey, payload}: {idempotencyKey: string; payload: ScheduleRequest}) =>
      dispatchApi.scheduleCampaign(campaignId, idempotencyKey, payload),
    onSuccess: (accepted) => {
      saveLastDispatch(campaignId, {
        dispatchId: accepted.dispatchId,
        startedAt: new Date().toISOString(),
        scheduledAt: accepted.scheduledAt,
      })
    },
  })

export const useDispatchPreview = (
  campaignId: number,
  payload: DispatchPreviewRequest | null,
  enabled: boolean,
) => {
  const payloadKey = payload ? JSON.stringify(payload) : ''
  return useQuery({
    queryKey: dispatchKeys.preview(campaignId, payloadKey),
    queryFn: () => dispatchApi.previewDispatch(campaignId, payload!),
    enabled: Number.isFinite(campaignId) && enabled && Boolean(payload),
    retry: false,
    staleTime: 15_000,
  })
}

export const useCancelCampaign = (campaignId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => dispatchApi.cancelCampaign(campaignId),
    onSuccess: (dispatch) => {
      queryClient.setQueryData(dispatchKeys.detail(dispatch.dispatchId), dispatch)
      void queryClient.invalidateQueries({queryKey: campaignsKeys.all})
    },
  })
}

const POLL_INTERVAL = 2000
const SCHEDULED_POLL_INTERVAL = 10_000

export const useDispatch = (dispatchId?: string) =>
  useQuery({
    queryKey: dispatchKeys.detail(dispatchId ?? ''),
    queryFn: () => dispatchApi.getDispatch(dispatchId!),
    enabled: Boolean(dispatchId),
    refetchInterval: (query) => {
      if (!dispatchId || query.state.status === 'error') return false
      const data = query.state.data
      if (!data) return POLL_INTERVAL
      if (!isDispatchActive(data.status)) return false
      return data.status === 'SCHEDULED' ? SCHEDULED_POLL_INTERVAL : POLL_INTERVAL
    },
  })

export const useCampaignReminders = (campaignId: number, enabled = true) =>
  useQuery({
    queryKey: dispatchKeys.reminders(campaignId),
    queryFn: () => dispatchApi.getReminders(campaignId),
    enabled: Number.isFinite(campaignId) && enabled,
  })

export const useCreateReminder = (campaignId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({idempotencyKey, payload}: {idempotencyKey: string; payload: CreateReminderRequest}) =>
      dispatchApi.createReminder(campaignId, idempotencyKey, payload),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({queryKey: dispatchKeys.reminders(campaignId)}),
      queryClient.invalidateQueries({queryKey: campaignsKeys.all}),
    ]),
  })
}

export const useCancelSeries = (campaignId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => dispatchApi.cancelSeries(campaignId),
    onSuccess: (result) => {
      result.affectedDispatches.forEach((dispatch) => {
        queryClient.setQueryData(dispatchKeys.detail(dispatch.dispatchId), dispatch)
      })
      return Promise.all([
        queryClient.invalidateQueries({queryKey: dispatchKeys.reminders(campaignId)}),
        queryClient.invalidateQueries({queryKey: campaignsKeys.all}),
      ])
    },
  })
}
