import { useId, useRef, useState } from 'react'
import type { MailContent } from '@/entities/editor/model/mail-content'
import { useCreateTemplate, useUpdateTemplate } from '@/entities/template'
import { ApiError } from '@/shared/api'
import { Modal } from '@/shared/ui/modal'
import { InputLabel } from '@/shared/ui/fields/input-label'
import { Checkbox } from '@/shared/ui/fields/checkbox'
import { ButtonsBlockDown } from '@/shared/ui/fields/buttons-block-down'
import { Notification } from '@/shared/ui/notification'

interface SaveTemplateModalProps {
  projectId: number
  templateId?: number
  initialName?: string
  fromCampaign?: boolean
  readContent: () => Promise<MailContent>
  onSaved: () => void
  onClose: () => void
}

export function SaveTemplateModal({
  projectId, templateId, initialName = '', fromCampaign, readContent, onSaved, onClose,
}: SaveTemplateModalProps) {
  const titleId = useId()
  const [name, setName] = useState(initialName)
  const [isPublic, setIsPublic] = useState(false)
  const [nameError, setNameError] = useState<string>()
  const [error, setError] = useState<string>()
  const [isSaving, setIsSaving] = useState(false)
  const savingRef = useRef(false)
  const create = useCreateTemplate(projectId)
  const update = useUpdateTemplate(templateId ?? 0)

  const save = async () => {
    if (savingRef.current) return
    const trimmed = name.trim()
    if (!trimmed || trimmed.length > 255) {
      setNameError(trimmed ? 'Название должно содержать не более 255 символов' : 'Введите название шаблона')
      return
    }

    savingRef.current = true
    setIsSaving(true)
    setError(undefined)
    try {
      const content = await readContent()
      if (templateId === undefined) await create.mutateAsync({ ...content, name: trimmed, isPublic })
      else await update.mutateAsync({ ...content, name: trimmed })
      onSaved()
    } catch (error) {
      setError(error instanceof ApiError ? error.message : 'Не удалось сохранить шаблон. Повторите попытку.')
    } finally {
      savingRef.current = false
      setIsSaving(false)
    }
  }

  const close = () => {
    if (!savingRef.current) onClose()
  }

  return (
    <Modal onClose={close} labelledBy={titleId}>
      <Modal.Header
        title={fromCampaign ? 'Сохранить как шаблон' : 'Сохранить шаблон'}
        description={fromCampaign ? 'Сохраним копию текущего письма в шаблоны проекта.' : undefined}
        titleId={titleId}
      />
      <Modal.Body>
        <InputLabel
          type="Input"
          label="Название"
          value={name}
          onChange={(event) => { setName(event.target.value); setNameError(undefined) }}
          error={nameError}
          disabled={isSaving}
          fullWidth
        />
        {templateId === undefined && (
          <Checkbox checked={isPublic} onChange={setIsPublic} disabled={isSaving}>
            Сделать публичным
          </Checkbox>
        )}
        {templateId === undefined && (
          <p>{isPublic ? 'Шаблон смогут использовать другие проекты.' : 'Шаблон будет доступен только этому проекту.'}</p>
        )}
        {error && <Notification type="alert" text={error} fullWidth />}
      </Modal.Body>
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={isSaving ? 'Сохраняем…' : 'Сохранить шаблон'}
          cancelTitle="Отмена"
          onAccept={save}
          onCancel={close}
          disabled={isSaving}
        />
      </Modal.Footer>
    </Modal>
  )
}
