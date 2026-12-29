import type {CampaignStatus} from "@/entities/campaigns/model/types";
import type {BadgeColor} from "@/shared/ui/badges";

const campaignStatusLabels: Record<CampaignStatus, string> = {
  DRAFT: 'Черновик',
  SCHEDULED: 'Запланирована',
  QUEUED: 'В очереди',
  SENDING: 'Отправляется',
  SENT: 'Отправлена',
  COMPLETED: 'Завершена',
  CANCELLING: 'Отменяется',
  CANCELLED: 'Отменена',
  PARTIALLY_CANCELLED: 'Частично отменена',
  FAILED: 'Ошибка отправки',
}

const campaignStatusColors: Record<CampaignStatus, BadgeColor> = {
  DRAFT: 'gray',
  QUEUED: 'gray',
  SCHEDULED: 'blue',
  SENDING: 'blue',
  SENT: 'green',
  COMPLETED: 'green',
  CANCELLING: 'red',
  CANCELLED: 'red',
  PARTIALLY_CANCELLED: 'red',
  FAILED: 'red',
}

export const getCampaignStatusLabel = (status: CampaignStatus): string => campaignStatusLabels[status] ?? status
export const getCampaignStatusColor = (status: CampaignStatus): BadgeColor => campaignStatusColors[status] ?? 'gray'
