import { useId } from 'react'
import { useSetTemplateVisibility, type TemplateSummary } from '@/entities/template'
import { Modal } from '@/shared/ui/modal'
import { ButtonsBlockDown } from '@/shared/ui/fields/buttons-block-down'
import { Notification } from '@/shared/ui/notification'

export function TemplateVisibilityModal({ template, onClose }: {
  template: TemplateSummary
  onClose: () => void
}) {
  const titleId = useId()
  const change = useSetTemplateVisibility(template.id)
  const close = () => {
    if (!change.isPending) onClose()
  }
  const action = template.isPublic ? 'Скрыть шаблон' : 'Сделать публичным'

  return (
    <Modal onClose={close} labelledBy={titleId}>
      <Modal.Header
        title={action + '?'}
        titleId={titleId}
        description={template.isPublic
          ? `«${template.name}» будет доступен только этому проекту.`
          : `Другие проекты смогут просматривать и использовать «${template.name}».`}
      />
      <Modal.Body>
        <Notification type="info" text="Уже созданные из шаблона рассылки сохранят своё содержимое." fullWidth />
        {change.error && <Notification type="alert" text={change.error.message} fullWidth />}
      </Modal.Body>
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={change.isPending ? 'Сохраняем…' : action}
          cancelTitle="Отмена"
          disabled={change.isPending}
          onCancel={close}
          onAccept={() => change.mutate(!template.isPublic, { onSuccess: onClose })}
        />
      </Modal.Footer>
    </Modal>
  )
}
