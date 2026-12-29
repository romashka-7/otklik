import {useCampaign} from "@/entities/campaigns";
import {NotFoundPage} from "@/pages/notfound-page";
import {generatePath, Navigate, useParams} from "react-router";
import {ROUTES} from "@/shared/config";
import {CampaignEditor} from "@/pages/editor-page/CampaignEditor.tsx";
import {MailEditorSkeleton} from "@/widgets/mail-editor";

const DraftEditor = ({projectId, campaignId}: {projectId: number; campaignId: number}) => {
  const { data: campaign, isPending } = useCampaign(campaignId)

  if (isPending) return <MailEditorSkeleton label="Загрузка письма…" withSettings />

  if (!campaign || campaign.projectId !== projectId) return <NotFoundPage />

  if (campaign.status !== 'DRAFT') {
    return <Navigate replace to={generatePath(ROUTES.PROJECTS.CAMPAIGNS.BASE, {projectId: String(projectId)})} />
  }

  return <CampaignEditor key={campaignId} campaign={campaign} />
}

export const EditorPage = () => {
  const params = useParams<{ projectId: string, campaignId: string }>()
  const projectId = Number(params.projectId)
  const campaignId = Number(params.campaignId)
  if (![projectId, campaignId].every((id) => Number.isSafeInteger(id) && id > 0)) return <NotFoundPage />
  return <DraftEditor projectId={projectId} campaignId={campaignId} />
}
