import {useId} from 'react'
import {type Group, useDeleteGroup} from '@/entities/recipients'
import {ApiError} from '@/shared/api'
import {ButtonsBlockDown} from '@/shared/ui/fields/buttons-block-down'
import {Modal} from '@/shared/ui/modal'
import {Notification} from '@/shared/ui/notification'

interface DeleteGroupModalProps {
  projectId: number
  group: Group
  onClose: () => void
  onDeleted?: (groupId: number) => void
}

export const DeleteGroupModal = ({projectId, group, onClose, onDeleted}: DeleteGroupModalProps) => {
  const titleId = useId()
  const deleteGroup = useDeleteGroup(projectId)

  const handleDelete = () => {
    if (deleteGroup.isPending) return
    deleteGroup.mutate(group.id, {
      onSuccess: () => {
        onDeleted?.(group.id)
        onClose()
      },
    })
  }

  const errorMessage = deleteGroup.error
    ? deleteGroup.error instanceof ApiError
      ? deleteGroup.error.message
      : 'Не удалось удалить группу'
    : undefined

  return (
    <Modal onClose={() => { if (!deleteGroup.isPending) onClose() }} labelledBy={titleId}>
      <Modal.Header
        title={`Удалить группу «${group.name}»?`}
        titleId={titleId}
        description="Группа будет скрыта из справочника. Уже выполненные рассылки сохранят свой состав получателей."
      />
      {errorMessage && (
        <Modal.Body>
          <Notification type="alert" text={errorMessage} fullWidth/>
        </Modal.Body>
      )}
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={deleteGroup.isPending ? 'Удаляем…' : 'Удалить'}
          onAccept={handleDelete}
          cancelTitle="Отмена"
          onCancel={() => { if (!deleteGroup.isPending) onClose() }}
          disabled={deleteGroup.isPending}
        />
      </Modal.Footer>
    </Modal>
  )
}
