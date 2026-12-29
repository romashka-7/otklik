import {api, type PageResponse, type PaginationParams} from "@/shared/api";
import type {
  Campaign,
  CampaignReportItem,
  CampaignReportParams,
  CampaignRequest,
  CampaignStatistics,
  OpeningDynamics,
  TestMessageStatus,
  TestSendRequest,
  TestSendResponse,
} from "@/entities/campaigns/model/types.ts";
import {ENDPOINTS} from "@/shared/config";

const parseFilename = (disposition: unknown): string => {
  if (typeof disposition !== 'string') return 'campaigns-report.xlsx'
  const match = /filename\*?=(?:UTF-8''|")?([^";\r\n"]+)/i.exec(disposition)
  return match?.[1] ? decodeURIComponent(match[1]) : 'campaigns-report.xlsx'
}

const buildReportParams = (params?: CampaignReportParams) => ({
  ...(params?.campaignId !== undefined ? { campaignId: params.campaignId } : {}),
  ...(params?.from && params?.to ? { from: params.from, to: params.to } : {}),
})

export const campaignsApi = {
  // POST /projects/{projectId}/campaigns — создать черновик
  async createCampaign(projectId: number, payload: CampaignRequest) {
    const { data } = await api.post<Campaign>(ENDPOINTS.PROJECTS_CAMPAIGNS(projectId), payload)
    return data
  },

  // GET /projects/{projectId}/campaigns — кампании проекта
  async getProjectCampaigns(projectId: number, params?: PaginationParams, signal?: AbortSignal) {
    const { data } = await api.get<PageResponse<Campaign>>(ENDPOINTS.PROJECTS_CAMPAIGNS(projectId), { params, signal })
    return data
  },

  async getAllProjectCampaigns(projectId: number, signal?: AbortSignal): Promise<Campaign[]> {
    const size = 100
    const first = await campaignsApi.getProjectCampaigns(projectId, { page: 0, size }, signal)
    if (first.items.length >= first.totalElements) return first.items

    const items = [...first.items]
    let page = 1
    while (items.length < first.totalElements) {
      const next = await campaignsApi.getProjectCampaigns(projectId, { page, size }, signal)
      if (next.items.length === 0) break
      items.push(...next.items)
      page += 1
    }
    return items
  },

  // GET /campaigns/{campaignId} — открыть письмо в редакторе
  async getCampaignById(campaignId: number) {
    const { data } = await api.get<Campaign>(ENDPOINTS.CAMPAIGNS(campaignId))
    return data
  },

  // PUT /campaigns/{campaignId} — сохранить черновик (передаются все редактируемые поля)
  async updateCampaign(campaignId: number, payload: CampaignRequest) {
    const { data } = await api.put<Campaign>(ENDPOINTS.CAMPAIGNS(campaignId), payload)
    return data
  },

  // DELETE /campaigns/{campaignId} — мягкое удаление кампании
  async deleteCampaign(campaignId: number) {
    await api.delete(ENDPOINTS.CAMPAIGNS(campaignId))
  },

  // GET /campaigns/{campaignId}/statistics — метрики кампании
  async getStatistics(campaignId: number) {
    const { data } = await api.get<CampaignStatistics>(ENDPOINTS.CAMPAIGN_STATISTICS(campaignId))
    return data
  },

  // GET /campaigns/{campaignId}/statistics/opening-dynamics — скорость открытий за 15/30/60 минут
  async getOpeningDynamics(campaignId: number) {
    const { data } = await api.get<OpeningDynamics>(ENDPOINTS.CAMPAIGN_OPENING_DYNAMICS(campaignId), {
      skipUnauthorized: true,
    })
    return data
  },

  // POST /campaigns/{campaignId}/test-send — создать тестовое
  async createTestMail(campaignId: number, payload: TestSendRequest) {
    const { data } = await api.post<TestSendResponse>(ENDPOINTS.CAMPAIGNS_TEST(campaignId), payload)
    return data
  },

  // GET /campaigns/{campaignId}/test-messages/{testMessageId} — статус и трекинг тестового письма
  async getTestMessage(campaignId: number, testMessageId: string) {
    const { data } = await api.get<TestMessageStatus>(ENDPOINTS.CAMPAIGN_TEST_MESSAGE(campaignId, testMessageId))
    return data
  },

  // GET /projects/{projectId}/reports/campaigns — сводный отчёт по рассылкам проекта
  async getProjectReport(
    projectId: number,
    params?: CampaignReportParams & PaginationParams,
    signal?: AbortSignal,
  ) {
    const reportParams = buildReportParams(params)
    const { data } = await api.get<PageResponse<CampaignReportItem>>(
      ENDPOINTS.PROJECT_CAMPAIGNS_REPORT(projectId),
      {
        params: {
          ...reportParams,
          page: params?.page,
          size: params?.size,
        },
        signal,
      },
    )
    return data
  },

  async getAllProjectReportItems(
    projectId: number,
    params?: CampaignReportParams,
    signal?: AbortSignal,
  ): Promise<CampaignReportItem[]> {
    const size = 100
    const first = await campaignsApi.getProjectReport(projectId, { ...params, page: 0, size }, signal)
    if (first.items.length >= first.totalElements) return first.items

    const items = [...first.items]
    let page = 1
    while (items.length < first.totalElements) {
      const next = await campaignsApi.getProjectReport(projectId, { ...params, page, size }, signal)
      if (next.items.length === 0) break
      items.push(...next.items)
      page += 1
    }
    return items
  },

  // GET /projects/{projectId}/reports/campaigns/export — выгрузить отчёт XLSX
  async exportProjectReport(projectId: number, params?: CampaignReportParams) {
    const response = await api.get<Blob>(ENDPOINTS.PROJECT_CAMPAIGNS_REPORT_EXPORT(projectId), {
      params: buildReportParams(params),
      responseType: 'blob',
    })
    return {
      blob: response.data,
      filename: parseFilename(response.headers['content-disposition']),
    }
  },
}
