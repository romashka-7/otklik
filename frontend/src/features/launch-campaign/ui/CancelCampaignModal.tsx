import {useId} from 'react'
import {useCancelCampaign, type Dispatch} from '@/entities/dispatch'
import {ApiError} from '@/shared/api'
import {ButtonsBlockDown} from '@/shared/ui/fields/buttons-block-down'
import {Modal} from '@/shared/ui/modal'
import {Notification} from '@/shared/ui/notification'

interface CancelCampaignModalProps {
  campaignId: number
  campaignName: string
  onClose: () => void
  onCancelled?: (dispatch: Dispatch) => void
}

export const CancelCampaignModal = ({campaignId, campaignName, onClose, onCancelled}: CancelCampaignModalProps) => {
  const titleId = useId()
  const cancel = useCancelCampaign(campaignId)

  const handleConfirm = () => {
    if (cancel.isPending) return
    cancel.mutate(undefined, {
      onSuccess: (dispatch) => {
        onCancelled?.(dispatch)
        onClose()
      },
    })
  }

  const errorMessage = cancel.error
    ? cancel.error instanceof ApiError
      ? cancel.error.message
      : 'Не удалось отменить рассылку'
    : undefined

  return (
    <Modal onClose={() => { if (!cancel.isPending) onClose() }} labelledBy={titleId}>
      <Modal.Header
        title={`Отменить рассылку «${campaignName}»?`}
        titleId={titleId}
        description="Запланированные и ожидающие письма не будут отправлены. Уже отправленные письма останутся в статистике."
      />
      {
        errorMessage &&
        <Modal.Body>
          <Notification type="alert" text={errorMessage} fullWidth/>
        </Modal.Body>
      }
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={cancel.isPending ? 'Отменяем…' : 'Отменить рассылку'}
          onAccept={handleConfirm}
          cancelTitle="Назад"
          onCancel={() => { if (!cancel.isPending) onClose() }}
          disabled={cancel.isPending}
        />
      </Modal.Footer>
    </Modal>
  )
}
