import {useId} from 'react'
import {type Campaign, useDeleteCampaign} from '@/entities/campaigns'
import {ApiError} from '@/shared/api'
import {ButtonsBlockDown} from '@/shared/ui/fields/buttons-block-down'
import {Modal} from '@/shared/ui/modal'
import {Notification} from '@/shared/ui/notification'

interface DeleteCampaignModalProps {
  campaign: Pick<Campaign, 'id' | 'name'>
  onClose: () => void
}

export const DeleteCampaignModal = ({campaign, onClose}: DeleteCampaignModalProps) => {
  const titleId = useId()
  const deleteCampaign = useDeleteCampaign()

  const handleDelete = () => {
    if (deleteCampaign.isPending) return
    deleteCampaign.mutate(campaign.id, {onSuccess: onClose})
  }

  const errorMessage = deleteCampaign.error
    ? deleteCampaign.error instanceof ApiError
      ? deleteCampaign.error.message
      : 'Не удалось удалить рассылку'
    : undefined

  return (
    <Modal onClose={() => { if (!deleteCampaign.isPending) onClose() }} labelledBy={titleId}>
      <Modal.Header
        title={`Удалить рассылку «${campaign.name}»?`}
        titleId={titleId}
        description="Рассылка будет скрыта из списков и отчётов. Если она ещё не завершена, сначала отмените отправку."
      />
      {errorMessage && (
        <Modal.Body>
          <Notification type="alert" text={errorMessage} fullWidth/>
        </Modal.Body>
      )}
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={deleteCampaign.isPending ? 'Удаляем…' : 'Удалить'}
          onAccept={handleDelete}
          cancelTitle="Отмена"
          onCancel={() => { if (!deleteCampaign.isPending) onClose() }}
          disabled={deleteCampaign.isPending}
        />
      </Modal.Footer>
    </Modal>
  )
}
