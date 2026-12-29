export type RecipientGender = 'M' | 'F'
export type RecipientKind = 'EMPLOYEE' | 'MAIL_GROUP'

export type RecipientSelection = {
  employeeIds: number[],
  departmentIds: number[],
  groupIds: number[],

  includeChildDepartments: boolean,

  filters: {
    city: string | null
    gender: RecipientGender | null
  },

  employeeEmails: string[],
}

export type ListKey = 'employeeIds' | 'departmentIds' | 'groupIds'

export type SelectionAction =
  | { type: 'toggle'; key: ListKey; id: number }
  | { type: 'setMany'; key: ListKey; ids: number[]; checked: boolean }
  | { type: 'setIncludeChildren'; value: boolean }
  | { type: 'setCity'; value: string | null }
  | { type: 'setGender'; value: RecipientGender | null }
  | { type: 'addEmployeeEmail'; email: string }
  | { type: 'removeEmployeeEmail'; email: string }
  | { type: 'clear' }
  | { type: 'reset'; selection: RecipientSelection }

export interface Department {
  id: number
  name: string
  parentId: number | null
}

export interface RecipientsResponse {
  campaignId: number
  selection: RecipientSelection
}

export interface FilterOption {
  value: string
  label: string
}

export interface Group {
  id: number
  name: string
}

export interface CreateGroupRequest {
  name: string
  employeeIds: number[]
  groupIds: number[]
}

export interface Employee {
  id: number
  fullName: string
  email: string
  departmentId: number | null
  city: string | null
}

export interface EmployeeFilters {
  q?: string
  departmentId?: number
  includeChildDepartments?: boolean
  city?: string
  gender?: RecipientGender
}

export type RejectionCode =
  | 'EMPLOYEE_NOT_AVAILABLE'
  | 'EMPLOYEE_DISMISSED'
  | 'EMPLOYEE_MASKED'
  | 'FILTER_MISMATCH'
  | 'EMAIL_UNAVAILABLE'
  | 'DUPLICATE_EMAIL'
  | 'EMPLOYEE_EMAIL_UNAVAILABLE'

export interface PreviewAccepted {
  employeeId: number | null
  fullName: string
  email: string
  recipientType?: RecipientKind
}

export interface PreviewRejected {
  employeeId: number | null
  code: RejectionCode
  message: string
  recipientType?: RecipientKind
  email?: string
}

export type PreviewKind = 'accepted' | 'rejected'

export interface RecipientPreview {
  campaignId: number
  previewId: string
  calculatedAt: string
  expiresAt: string
  candidateCount: number
  acceptedCount: number
  rejectedCount: number
  accepted: PreviewAccepted[]
  rejected: PreviewRejected[]
  rejectionSummary: { code: RejectionCode; count: number }[]
  acceptedTruncated: boolean
  rejectedTruncated: boolean
}

export type PreviewItem<K extends PreviewKind> = K extends 'accepted' ? PreviewAccepted : PreviewRejected

export interface PreviewItemsPage<K extends PreviewKind> {
  previewId: string
  campaignId: number
  kind: K
  items: PreviewItem<K>[]
  page: number
  size: number
  totalElements: number
}
