import { useId } from 'react'
import { type TemplateSummary, useDeleteTemplate } from '@/entities/template'
import { ApiError } from '@/shared/api'
import { ButtonsBlockDown } from '@/shared/ui/fields/buttons-block-down'
import { Modal } from '@/shared/ui/modal'
import { Notification } from '@/shared/ui/notification'

interface DeleteTemplateModalProps {
  template: Pick<TemplateSummary, 'id' | 'name'>
  onClose: () => void
  onDeleted?: () => void
}

export function DeleteTemplateModal({ template, onClose, onDeleted }: DeleteTemplateModalProps) {
  const titleId = useId()
  const deleteTemplate = useDeleteTemplate()

  const handleDelete = () => {
    if (deleteTemplate.isPending) return
    deleteTemplate.mutate(template.id, {
      onSuccess: () => {
        onDeleted?.()
        onClose()
      },
    })
  }

  const errorMessage = deleteTemplate.error
    ? deleteTemplate.error instanceof ApiError
      ? deleteTemplate.error.message
      : 'Не удалось удалить шаблон'
    : undefined

  return (
    <Modal onClose={() => { if (!deleteTemplate.isPending) onClose() }} labelledBy={titleId}>
      <Modal.Header
        title={`Удалить шаблон «${template.name}»?`}
        titleId={titleId}
        description="Шаблон исчезнет из списков и больше не будет доступен для новых рассылок. Уже созданные рассылки сохранят свой текст."
      />
      {errorMessage && (
        <Modal.Body>
          <Notification type="alert" text={errorMessage} fullWidth />
        </Modal.Body>
      )}
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={deleteTemplate.isPending ? 'Удаляем…' : 'Удалить'}
          onAccept={handleDelete}
          cancelTitle="Отмена"
          onCancel={() => { if (!deleteTemplate.isPending) onClose() }}
          disabled={deleteTemplate.isPending}
        />
      </Modal.Footer>
    </Modal>
  )
}
