import { useMutation, useQueryClient } from '@tanstack/react-query'
import { campaignsApi, campaignsKeys, type Campaign } from '@/entities/campaigns'
import { recipientsApi, type RecipientSelection } from '@/entities/recipients'

const formatRelaunchName = (name: string) => {
  const trimmed = name.trim()
  if (trimmed.endsWith('(повтор)')) return trimmed
  return `${trimmed.slice(0, 246)} (повтор)`
}

const hasSelection = (selection: RecipientSelection | null | undefined): selection is RecipientSelection =>
  Boolean(
    selection && (
      selection.departmentIds.length > 0
      || selection.groupIds.length > 0
      || selection.employeeIds.length > 0
      || (selection.employeeEmails?.length ?? 0) > 0
      || Boolean(selection.filters?.city)
      || Boolean(selection.filters?.gender)
    ),
  )

export const useRelaunchCampaign = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (campaignId: number): Promise<Campaign> => {
      const source = await campaignsApi.getCampaignById(campaignId)
      const recipients = await recipientsApi.getRecipients(campaignId).catch(() => null)

      const created = await campaignsApi.createCampaign(source.projectId, {
        name: formatRelaunchName(source.name),
        subject: source.subject,
        htmlBody: source.htmlBody,
        editorState: source.editorState,
        sendMode: source.sendMode,
        senderId: source.senderId,
      })

      const selection = recipients?.selection
      if (hasSelection(selection)) {
        await recipientsApi.saveRecipients(created.id, selection)
      }

      queryClient.setQueryData(campaignsKeys.detail(created.id), created)
      void queryClient.invalidateQueries({ queryKey: campaignsKeys.projectLists(source.projectId) })
      return created
    },
  })
}
