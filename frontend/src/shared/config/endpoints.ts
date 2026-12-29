export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

type Id = number | string

export const ENDPOINTS = {

  AUTH_LOGIN: '/auth/login',
  AUTH_ME: '/auth/me',
  AUTH_LOGOUT: '/auth/logout',

  PROJECTS: '/projects',
  PROJECT: (projectId: Id) => `/projects/${projectId}`,

  SENDERS: (projectId: Id) => `/projects/${projectId}/senders`,

  PROJECTS_CAMPAIGNS: (projectId: Id) => `/projects/${projectId}/campaigns`,
  PROJECT_TEMPLATES: (projectId: Id) => `/projects/${projectId}/templates`,
  TEMPLATE: (templateId: Id) => `/templates/${templateId}`,
  TEMPLATE_VISIBILITY: (templateId: Id) => `/templates/${templateId}/visibility`,
  PROJECTS_SENDERS: (projectId: Id) => `/projects/${projectId}/senders`,
  CAMPAIGNS: (campaignId: Id) => `/campaigns/${campaignId}`,
  CAMPAIGNS_TEST: (campaignId: Id) => `/campaigns/${campaignId}/test-send`,
  CAMPAIGN_TEST_MESSAGE: (campaignId: Id, testMessageId: string) =>
    `/campaigns/${campaignId}/test-messages/${testMessageId}`,
  CAMPAIGNS_SEND: (campaignId: Id) => `/campaigns/${campaignId}/send`,
  CAMPAIGNS_SCHEDULE: (campaignId: Id) => `/campaigns/${campaignId}/schedule`,
  CAMPAIGNS_DISPATCH_PREVIEW: (campaignId: Id) => `/campaigns/${campaignId}/dispatch-preview`,
  CAMPAIGNS_CANCEL: (campaignId: Id) => `/campaigns/${campaignId}/cancel`,
  CAMPAIGN_REMINDERS: (campaignId: Id) => `/campaigns/${campaignId}/reminders`,
  CAMPAIGN_SERIES_CANCEL: (campaignId: Id) => `/campaigns/${campaignId}/series/cancel`,
  CAMPAIGN_STATISTICS: (campaignId: Id) => `/campaigns/${campaignId}/statistics`,
  CAMPAIGN_OPENING_DYNAMICS: (campaignId: Id) => `/campaigns/${campaignId}/statistics/opening-dynamics`,
  PROJECT_CAMPAIGNS_REPORT: (projectId: Id) => `/projects/${projectId}/reports/campaigns`,
  PROJECT_CAMPAIGNS_REPORT_EXPORT: (projectId: Id) => `/projects/${projectId}/reports/campaigns/export`,
  DISPATCH: (dispatchId: string) => `/dispatches/${dispatchId}`,

  DEPARTMENTS: (projectId: Id) => `/projects/${projectId}/departments`,
  GROUPS: (projectId: Id) => `/projects/${projectId}/groups`,
  GROUP: (projectId: Id, groupId: Id) => `/projects/${projectId}/groups/${groupId}`,
  EMPLOYEES: (projectId: Id) => `/projects/${projectId}/employees`,
  CAMPAIGN_RECIPIENTS: (campaignId: Id) => `/campaigns/${campaignId}/recipients`,
  RECIPIENTS_PREVIEW: (campaignId: Id) => `/campaigns/${campaignId}/recipients/preview`,
  RECIPIENT_PREVIEW_ITEMS: (campaignId: Id, previewId: string) =>
    `/campaigns/${campaignId}/recipient-previews/${previewId}/items`,
  RECIPIENT_FILTER_OPTIONS: (projectId: Id) => `/projects/${projectId}/recipient-filter-options`,
}
