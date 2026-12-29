import type {PaginationParams} from "@/shared/api";
import type {CampaignReportParams} from "@/entities/campaigns/model/types.ts";

export const campaignsKeys = {
  all: ['campaigns'] as const,
  lists: () => [...campaignsKeys.all, 'list'] as const,
  projectLists: (projectId: number) => [...campaignsKeys.lists(), projectId] as const,
  projectList: (projectId: number, params?: PaginationParams) =>
    [...campaignsKeys.projectLists(projectId), params ?? {}] as const,
  projectAll: (projectId: number) => [...campaignsKeys.projectLists(projectId), 'all'] as const,
  details: () => [...campaignsKeys.all, 'detail'] as const,
  detail: (campaignId: number) => [...campaignsKeys.details(), campaignId] as const,
  statistics: (campaignId: number) => [...campaignsKeys.all, 'statistics', campaignId] as const,
  openingDynamics: (campaignId: number) => [...campaignsKeys.all, 'opening-dynamics', campaignId] as const,
  testMessage: (campaignId: number, testMessageId: string) =>
    [...campaignsKeys.all, 'test-message', campaignId, testMessageId] as const,
  reports: (projectId: number) => [...campaignsKeys.all, 'reports', projectId] as const,
  report: (projectId: number, params?: CampaignReportParams) =>
    [...campaignsKeys.reports(projectId), params ?? {}] as const,
}
