export type DispatchStatus =
  | 'SCHEDULED'
  | 'QUEUED'
  | 'SENDING'
  | 'COMPLETED'
  | 'CANCELLING'
  | 'CANCELLED'
  | 'PARTIALLY_CANCELLED'
  | 'FAILED'

export type ScheduleMode = 'FIXED' | 'ACTIVITY' | 'RECIPIENT_TZ'

export type ScheduleRequest =
  | { scheduledAt: string }
  | { mode: 'ACTIVITY'; sendDate: string; timeZone: string; standardTime: string }
  | { mode: 'RECIPIENT_TZ'; sendDate: string; localTime: string }

export type DispatchPreviewRequest =
  | { mode: 'IMMEDIATE' }
  | ScheduleRequest

export type DispatchWarningCode = 'QUEUE_BUSY' | 'SCHEDULE_OVERLAP'

export interface DispatchWarning {
  code: DispatchWarningCode
  message: string
}

export interface DispatchPreview {
  recipientCount: number
  priority: 'HIGH' | 'LOW'
  plannedStartAt: string | null
  estimatedFinishAt: string | null
  warnings: DispatchWarning[]
}

export type ReminderAudience = 'ALL' | 'NOT_OPENED'

export interface DispatchAccepted {
  dispatchId: string
  campaignId: number
  status: 'QUEUED' | 'SCHEDULED'
  recipientCount: number
  scheduledAt?: string
  scheduleMode?: ScheduleMode
}

export interface Dispatch {
  dispatchId: string
  campaignId: number
  status: DispatchStatus
  total: number
  scheduledAt?: string
  scheduled?: number
  queued: number
  sending: number
  sent: number
  failed: number
  unknown: number
  cancelled?: number
  scheduleMode?: ScheduleMode
  estimatedFinishAt?: string | null
}

export interface LastDispatch {
  dispatchId: string
  startedAt: string
  scheduledAt?: string
}

export interface CampaignReminder {
  campaignId: number
  parentCampaignId: number
  dispatchId: string
  name: string
  subject: string
  status: DispatchStatus
  scheduledAt: string
  audience?: ReminderAudience
}

export interface CreateReminderRequest {
  name: string
  subject: string
  htmlBody: string
  scheduledAt: string
  audience?: ReminderAudience
}

export interface SeriesCancellation {
  parentCampaignId: number
  affectedDispatches: Dispatch[]
}

export const isDispatchActive = (status: DispatchStatus) =>
  status === 'SCHEDULED' || status === 'QUEUED' || status === 'SENDING' || status === 'CANCELLING'

export const isDispatchCancellable = (status: DispatchStatus) =>
  status === 'SCHEDULED' || status === 'QUEUED' || status === 'SENDING'
