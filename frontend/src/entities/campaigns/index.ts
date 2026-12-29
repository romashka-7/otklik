export {
  useCampaigns,
  useAllProjectCampaigns,
  useCampaign,
  useCreateCampaign,
  useUpdateCampaign,
  useDeleteCampaign,
  useTestMail,
  useTestMessage,
  useCampaignStatistics,
  useCampaignOpeningDynamics,
  useProjectCampaignReport,
  useCampaignReportRow,
} from './api/query.ts'
export {campaignsApi} from './api/api.ts'
export {campaignsKeys} from './api/queryKeys.ts'
export type {
  Campaign,
  CampaignRequest,
  CampaignStatistics,
  OpeningDynamics,
  OpeningDynamicsPoint,
  TestMessageStatus,
  TestMessageTracking,
  CampaignReportItem,
  CampaignReportParams,
  CampaignStatus,
  SendMode,
  EditorState,
} from './model/types.ts'
