import type { MailContent } from '@/entities/editor/model/mail-content'

export type { EditorState } from '@/entities/editor/model/mail-content'

export type SendMode = 'COMMON' | 'INDIVIDUAL'

export type CampaignStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'QUEUED'
  | 'SENDING'
  | 'SENT'
  | 'COMPLETED'
  | 'CANCELLING'
  | 'CANCELLED'
  | 'PARTIALLY_CANCELLED'
  | 'FAILED'

export interface Campaign extends MailContent {
  id: number,
  projectId: number,
  name: string,
  subject: string,
  senderId: number | null,
  sendMode: SendMode,
  status: CampaignStatus,
  createdAt: string,
  updatedAt: string
}

export interface CampaignRequest extends MailContent {
  name: string,
  subject: string,
  sendMode: SendMode,
  senderId: number | null
}

export interface TestSendRequest {
  to: string,
  previewEmployeeId?: number
}


// TODO Статусы тестового письма, пока строка просто
export interface TestSendResponse {
  testMessageId: string,
  status: string
}

export interface TestMessageTracking {
  enabled: boolean
  opened: boolean
  clicked: boolean
  firstOpenedAt: string | null
  firstClickedAt: string | null
  lastSyncedAt: string | null
}

export interface TestMessageStatus {
  testMessageId: string
  campaignId: number
  status: string
  errorCode: string | null
  acceptedAt: string
  finishedAt: string | null
  tracking: TestMessageTracking
}


export interface CampaignStatistics {
  campaignId: number
  sentMessages: number
  uniqueOpenedMessages: number
  uniqueClickedMessages: number
  lastSyncedAt: string | null
}

export interface OpeningDynamicsPoint {
  minutes: 15 | 30 | 60
  uniqueOpenedMessages: number
  isComplete: boolean
}

export interface OpeningDynamics {
  campaignId: number
  startedAt: string | null
  asOf: string
  sentMessages: number
  uniqueOpenedMessages: number
  points: OpeningDynamicsPoint[]
}

export interface CampaignReportItem {
  campaignId: number
  name: string
  status: CampaignStatus
  firstSentAt: string | null
  reportAt?: string
  sentMessages: number
  failedMessages?: number
  cancelledMessages: number
  uniqueOpenedMessages: number
  uniqueClickedMessages: number
}

export interface CampaignReportParams {
  campaignId?: number
  from?: string
  to?: string
}
