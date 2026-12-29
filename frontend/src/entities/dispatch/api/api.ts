import {api} from '@/shared/api'
import {ENDPOINTS} from '@/shared/config'
import type {
  CampaignReminder,
  CreateReminderRequest,
  Dispatch,
  DispatchAccepted,
  DispatchPreview,
  DispatchPreviewRequest,
  ScheduleRequest,
  SeriesCancellation,
} from '../model/types'

export const dispatchApi = {
  async sendCampaign(campaignId: number, idempotencyKey: string) {
    const {data} = await api.post<DispatchAccepted>(ENDPOINTS.CAMPAIGNS_SEND(campaignId), undefined, {
      headers: {'Idempotency-Key': idempotencyKey},
    })
    return data
  },

  async scheduleCampaign(campaignId: number, idempotencyKey: string, payload: ScheduleRequest) {
    const {data} = await api.post<DispatchAccepted>(
      ENDPOINTS.CAMPAIGNS_SCHEDULE(campaignId),
      payload,
      {headers: {'Idempotency-Key': idempotencyKey}},
    )
    return data
  },

  async previewDispatch(campaignId: number, payload: DispatchPreviewRequest) {
    const {data} = await api.post<DispatchPreview>(
      ENDPOINTS.CAMPAIGNS_DISPATCH_PREVIEW(campaignId),
      payload,
      {skipUnauthorized: true},
    )
    return data
  },

  async cancelCampaign(campaignId: number) {
    const {data} = await api.post<Dispatch>(ENDPOINTS.CAMPAIGNS_CANCEL(campaignId))
    return data
  },

  async getDispatch(dispatchId: string) {
    const {data} = await api.get<Dispatch>(ENDPOINTS.DISPATCH(dispatchId))
    return data
  },

  async getReminders(campaignId: number) {
    const {data} = await api.get<CampaignReminder[]>(ENDPOINTS.CAMPAIGN_REMINDERS(campaignId))
    return data
  },

  async createReminder(campaignId: number, idempotencyKey: string, payload: CreateReminderRequest) {
    const {data} = await api.post<CampaignReminder>(
      ENDPOINTS.CAMPAIGN_REMINDERS(campaignId),
      payload,
      {headers: {'Idempotency-Key': idempotencyKey}},
    )
    return data
  },

  async cancelSeries(campaignId: number) {
    const {data} = await api.post<SeriesCancellation>(ENDPOINTS.CAMPAIGN_SERIES_CANCEL(campaignId))
    return data
  },
}
