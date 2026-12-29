import type {BadgeColor} from '@/shared/ui/badges'
import type {DispatchStatus, ReminderAudience, ScheduleMode} from '../model/types'

const labels: Record<DispatchStatus, string> = {
  SCHEDULED: 'Запланирована',
  QUEUED: 'В очереди',
  SENDING: 'Отправляется',
  COMPLETED: 'Завершено',
  CANCELLING: 'Отменяется',
  CANCELLED: 'Отменена',
  PARTIALLY_CANCELLED: 'Частично отменена',
  FAILED: 'Ошибка',
}

const colors: Record<DispatchStatus, BadgeColor> = {
  SCHEDULED: 'blue',
  QUEUED: 'gray',
  SENDING: 'blue',
  COMPLETED: 'green',
  CANCELLING: 'red',
  CANCELLED: 'red',
  PARTIALLY_CANCELLED: 'red',
  FAILED: 'red',
}

const scheduleModeLabels: Record<ScheduleMode, string> = {
  FIXED: 'По расписанию',
  ACTIVITY: 'По активности',
  RECIPIENT_TZ: 'По часовому поясу',
}

const reminderAudienceLabels: Record<ReminderAudience, string> = {
  ALL: 'Всем получателям',
  NOT_OPENED: 'Только не открывшим',
}

export const getDispatchStatusLabel = (status: DispatchStatus) => labels[status] ?? status
export const getDispatchStatusColor = (status: DispatchStatus): BadgeColor => colors[status] ?? 'gray'
export const getScheduleModeLabel = (mode?: ScheduleMode) => (mode ? scheduleModeLabels[mode] ?? mode : undefined)
export const getReminderAudienceLabel = (audience?: ReminderAudience) =>
  reminderAudienceLabels[audience ?? 'ALL'] ?? 'Всем получателям'
