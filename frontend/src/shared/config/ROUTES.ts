export const ROUTES = {
  MAIN: '/',
  LOGIN: '/login',
  NOTFOUND: '/notfound',
  PROJECTS: {
    BASE: '/projects',
    DETAIL: '/projects/:projectId',
    STATISTICS: '/projects/:projectId/statistics',
    CAMPAIGN_STATISTICS: '/projects/:projectId/statistics/:campaignId',
    TEMPLATES: {
      BASE: '/projects/:projectId/templates',
      NEW: '/projects/:projectId/templates/new',
      DETAIL: '/projects/:projectId/templates/:templateId',
      EDITOR: '/projects/:projectId/templates/:templateId/editor',
    },
    CAMPAIGNS: {
      BASE: '/projects/:projectId/campaigns',
      DETAIL: '/projects/:projectId/campaigns/:campaignId',
      EDITOR: '/projects/:projectId/campaigns/:campaignId/editor',
      REMINDER_NEW: '/projects/:projectId/campaigns/:campaignId/reminders/new',
    },
  },
  TEMPLATES: {
    BASE: '/templates',
    DETAIL: '/templates/:templateId'
  },
  STATISTICS: {
    BASE: '/statistics',
  },
} as const
