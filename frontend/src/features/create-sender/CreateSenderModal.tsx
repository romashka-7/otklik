import {useId, useState} from 'react'
import {type Sender, useCreateSender} from '@/entities/senders'
import {ApiError} from '@/shared/api'
import {ButtonsBlockDown} from '@/shared/ui/fields/buttons-block-down'
import {InputLabel} from '@/shared/ui/fields/input-label'
import {Modal} from '@/shared/ui/modal'
import {Notification} from '@/shared/ui/notification'

interface CreateSenderModalProps {
  projectId: number
  onClose: () => void
  onCreated?: (sender: Sender) => void
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const CreateSenderModal = ({projectId, onClose, onCreated}: CreateSenderModalProps) => {
  const titleId = useId()
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [emailError, setEmailError] = useState<string>()
  const [nameError, setNameError] = useState<string>()
  const createSender = useCreateSender(projectId)

  const handleCreate = () => {
    if (createSender.isPending) return

    const trimmedEmail = email.trim()
    const trimmedName = displayName.trim()

    if (!trimmedEmail || trimmedEmail.length > 255 || !EMAIL_PATTERN.test(trimmedEmail)) {
      setEmailError('Введите корректный email до 255 символов')
      return
    }
    if (trimmedName.length > 255) {
      setNameError('Имя не должно превышать 255 символов')
      return
    }

    createSender.mutate(
      {
        email: trimmedEmail,
        displayName: trimmedName ? trimmedName : null,
      },
      {
        onSuccess: (sender) => {
          onCreated?.(sender)
          onClose()
        },
      },
    )
  }

  return (
    <Modal onClose={() => { if (!createSender.isPending) onClose() }} labelledBy={titleId}>
      <Modal.Header
        title="Добавить отправителя"
        titleId={titleId}
        description="Адрес появится в списке отправителей этого проекта. Возможность отправки зависит от настроек SMTP."
      />
      <Modal.Body>
        <InputLabel
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setEmailError(undefined)
          }}
          type="Input"
          inputType="email"
          label="Email"
          placeholder="hr@company.ru"
          error={emailError}
          disabled={createSender.isPending}
          fullWidth
        />
        <InputLabel
          value={displayName}
          onChange={(e) => {
            setDisplayName(e.target.value)
            setNameError(undefined)
          }}
          type="Input"
          label="Отображаемое имя"
          placeholder="Отдел кадров (необязательно)"
          error={nameError}
          disabled={createSender.isPending}
          fullWidth
        />
        {createSender.isError && (
          <Notification
            type="alert"
            text={createSender.error instanceof ApiError ? createSender.error.message : 'Не удалось добавить отправителя'}
            fullWidth
          />
        )}
      </Modal.Body>
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={createSender.isPending ? 'Добавляем…' : 'Добавить'}
          onAccept={handleCreate}
          cancelTitle="Отмена"
          onCancel={() => { if (!createSender.isPending) onClose() }}
          disabled={createSender.isPending}
        />
      </Modal.Footer>
    </Modal>
  )
}
