import {keepPreviousData, useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {ApiError, type PaginationParams} from "@/shared/api";
import type {Campaign, CampaignReportParams, CampaignRequest, TestSendRequest} from "@/entities/campaigns/model/types.ts";
import {campaignsApi} from "./api.ts";
import {campaignsKeys} from "./queryKeys.ts";

const hasTransientCampaign = (items?: Campaign[]) =>
  items?.some((c) => c.status === 'CANCELLING' || c.status === 'QUEUED' || c.status === 'SENDING') ?? false

export const useCampaigns = (projectId: number, params?: PaginationParams, enabled = true) => {
  return useQuery({
    queryKey: campaignsKeys.projectList(projectId, params),
    queryFn: ({ signal }) => campaignsApi.getProjectCampaigns(projectId, params, signal),
    placeholderData: keepPreviousData,
    enabled: Number.isFinite(projectId) && enabled,
    refetchInterval: (query) => (hasTransientCampaign(query.state.data?.items) ? 2000 : false),
  })
}

export const useAllProjectCampaigns = (projectId: number, enabled = true) => {
  return useQuery({
    queryKey: campaignsKeys.projectAll(projectId),
    queryFn: ({ signal }) => campaignsApi.getAllProjectCampaigns(projectId, signal),
    enabled: Number.isFinite(projectId) && enabled,
    placeholderData: keepPreviousData,
    refetchInterval: (query) => (hasTransientCampaign(query.state.data) ? 2000 : false),
  })
}

export const useCampaign = (campaignId: number) => {
  return useQuery({
    queryKey: campaignsKeys.detail(campaignId),
    queryFn: () => campaignsApi.getCampaignById(campaignId),
    enabled: Number.isFinite(campaignId),
  })
}

export const useCreateCampaign = (projectId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CampaignRequest) => campaignsApi.createCampaign(projectId, payload),
    onSuccess: (campaign) => {
      queryClient.setQueryData(campaignsKeys.detail(campaign.id), campaign)
      return queryClient.invalidateQueries({ queryKey: campaignsKeys.projectLists(projectId) })
    },
  })
}

export const useUpdateCampaign = (campaignId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CampaignRequest) => campaignsApi.updateCampaign(campaignId, payload),
    onSuccess: (campaign) => {
      queryClient.setQueryData(campaignsKeys.detail(campaign.id), campaign)
      return queryClient.invalidateQueries({ queryKey: campaignsKeys.projectLists(campaign.projectId) })
    },
  })
}

export const useDeleteCampaign = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (campaignId: number) => campaignsApi.deleteCampaign(campaignId),
    onSuccess: (_data, campaignId) => {
      queryClient.removeQueries({ queryKey: campaignsKeys.detail(campaignId) })
      return queryClient.invalidateQueries({ queryKey: campaignsKeys.all })
    },
  })
}

export const useTestMail = (campaignId: number)=> {
  return useMutation({
    mutationFn: (payload: TestSendRequest)=> campaignsApi.createTestMail(campaignId, payload),
  })
}

export const useTestMessage = (campaignId: number, testMessageId?: string) => {
  return useQuery({
    queryKey: campaignsKeys.testMessage(campaignId, testMessageId ?? ''),
    queryFn: () => campaignsApi.getTestMessage(campaignId, testMessageId!),
    enabled: Number.isFinite(campaignId) && Boolean(testMessageId),
    refetchInterval: (query) => {
      if (!testMessageId || query.state.status === 'error') return false
      const data = query.state.data
      if (data && data.status === 'FAILED') return false
      if (data && data.tracking.opened && data.tracking.clicked) return false
      return 3000
    },
  })
}

export const useCampaignStatistics = (campaignId: number) => {
  return useQuery({
    queryKey: campaignsKeys.statistics(campaignId),
    queryFn: () => campaignsApi.getStatistics(campaignId),
    enabled: Number.isFinite(campaignId),
    refetchInterval: 30_000,
  })
}

export const useCampaignOpeningDynamics = (campaignId: number, enabled = true) => {
  return useQuery({
    queryKey: campaignsKeys.openingDynamics(campaignId),
    queryFn: () => campaignsApi.getOpeningDynamics(campaignId),
    enabled: Number.isFinite(campaignId) && enabled,
    refetchInterval: 30_000,
    retry: (count, error) => !(error instanceof ApiError && (error.status === 401 || error.status === 404 || error.status === 501)) && count < 1,
  })
}

export const useCampaignReportRow = (projectId: number, campaignId: number, enabled = true) => {
  return useQuery({
    queryKey: campaignsKeys.report(projectId, { campaignId }),
    queryFn: async ({ signal }) => {
      const page = await campaignsApi.getProjectReport(projectId, { campaignId, page: 0, size: 1 }, signal)
      return page.items[0] ?? null
    },
    enabled: Number.isFinite(projectId) && Number.isFinite(campaignId) && enabled,
  })
}

export const useProjectCampaignReport = (
  projectId: number,
  params?: CampaignReportParams,
  enabled = true,
) => {
  return useQuery({
    queryKey: campaignsKeys.report(projectId, params),
    queryFn: ({ signal }) => campaignsApi.getAllProjectReportItems(projectId, params, signal),
    enabled: Number.isFinite(projectId) && enabled,
    placeholderData: keepPreviousData,
  })
}
