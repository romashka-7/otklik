import { useId, useRef, useState } from 'react'
import { generatePath, useNavigate } from 'react-router'
import { type SendMode, useCreateCampaign } from '@/entities/campaigns'
import { useSenders } from '@/entities/senders'
import { templatesApi, type TemplateSummary } from '@/entities/template'
import { ApiError } from '@/shared/api'
import { ROUTES } from '@/shared/config'
import { Modal } from '@/shared/ui/modal'
import { InputLabel } from '@/shared/ui/fields/input-label'
import { Select } from '@/shared/ui/fields/select'
import { CheckboxPanel } from '@/shared/ui/fields/radio-panel'
import { ButtonsBlockDown } from '@/shared/ui/fields/buttons-block-down'
import { Notification } from '@/shared/ui/notification'
import styles from './CreateCampaignModal.module.css'

interface CreateCampaignModalProps {
  projectId: number
  onClose: () => void
  template?: Pick<TemplateSummary, 'id' | 'name'>
}

const types: { name: string; description: string; value: SendMode }[] = [
  { name: 'Общее письмо', description: 'Одно письмо на всех адресатов', value: 'COMMON' },
  { name: 'Индивидуальные письма', description: 'Каждый адресат получает своё письмо', value: 'INDIVIDUAL' },
]

export function CreateCampaignModal({ projectId, onClose, template }: CreateCampaignModalProps) {
  const navigate = useNavigate()
  const titleId = useId()
  const senderSelectId = useId()
  const [name, setName] = useState('')
  const [subject, setSubject] = useState('')
  const [sendMode, setSendMode] = useState<SendMode>('COMMON')
  const [selectedSender, setSelectedSender] = useState<string | null>(null)
  const [nameError, setNameError] = useState<string>()
  const [subjectError, setSubjectError] = useState<string>()
  const [error, setError] = useState<string>()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submitting = useRef(false)
  const createCampaign = useCreateCampaign(projectId)
  const { data: senders = [] } = useSenders(projectId)

  const senderValue = selectedSender ?? (senders[0] ? String(senders[0].id) : '')
  const sendersOptions = [
    { value: '', label: 'Выберите отправителя' },
    ...senders.map(({ id, displayName, email }) => ({
      value: String(id),
      label: displayName ? `${displayName} <${email}>` : email,
    })),
  ]

  const close = () => {
    if (!submitting.current) onClose()
  }

  const handleCreate = async () => {
    if (submitting.current) return
    const trimmedName = name.trim()
    const trimmedSubject = subject.trim()
    if (!trimmedName) {
      setNameError('Введите название письма')
      return
    }
    if (trimmedName.length > 255) {
      setNameError('Название письма должно содержать не более 255 символов')
      return
    }
    if (trimmedSubject.length > 255) {
      setSubjectError('Тема письма должна содержать не более 255 символов')
      return
    }

    submitting.current = true
    setIsSubmitting(true)
    setError(undefined)
    try {
      const source = template ? await templatesApi.get(template.id) : undefined
      if (source && source.projectId !== projectId && !source.isPublic) {
        throw new ApiError('Этот шаблон больше недоступен в проекте', 403)
      }

      const campaign = await createCampaign.mutateAsync({
        name: trimmedName,
        subject: trimmedSubject,
        htmlBody: source?.htmlBody ?? '',
        editorState: source?.editorState ?? null,
        sendMode,
        senderId: senderValue ? Number(senderValue) : null,
      })
      onClose()
      navigate(generatePath(ROUTES.PROJECTS.CAMPAIGNS.EDITOR, {
        projectId: String(campaign.projectId),
        campaignId: String(campaign.id),
      }))
    } catch (error) {
      setError(error instanceof ApiError ? error.message : 'Не удалось создать рассылку. Повторите попытку.')
    } finally {
      submitting.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <Modal onClose={close} labelledBy={titleId} className={styles.modal}>
      <Modal.Header
        title="Новая рассылка"
        titleId={titleId}
        description={template ? `Шаблон «${template.name}»` : undefined}
      />
      <Modal.Body>
        <InputLabel
          value={name}
          onChange={(event) => { setName(event.target.value); setNameError(undefined) }}
          type="Input"
          placeholder="Название письма"
          label="Название"
          classNameInput={styles.input}
          error={nameError}
          disabled={isSubmitting}
        />
        <InputLabel
          value={subject}
          onChange={(event) => { setSubject(event.target.value); setSubjectError(undefined) }}
          type="Input"
          placeholder="Введите тему письма, которую увидит получатель"
          label="Тема письма"
          classNameInput={styles.input}
          error={subjectError}
          disabled={isSubmitting}
        />
        {senders.length > 0 && (
          <div className={styles.field}>
            <label htmlFor={senderSelectId} className={styles.label}>Отправитель</label>
            <Select
              id={senderSelectId}
              options={sendersOptions}
              value={senderValue}
              onChange={(event) => setSelectedSender(event.currentTarget.value)}
              disabled={isSubmitting}
            />
          </div>
        )}
        <CheckboxPanel<SendMode>
          title="Режим отправки"
          values={types}
          currentValue={sendMode}
          setValue={setSendMode}
          checkBoxGroup="Режим отправки"
        />
        {error && <Notification type="alert" text={error} fullWidth />}
      </Modal.Body>
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={isSubmitting ? 'Создаём…' : 'Создать и открыть редактор'}
          onAccept={handleCreate}
          cancelTitle="Отмена"
          onCancel={close}
          disabled={isSubmitting}
        />
      </Modal.Footer>
    </Modal>
  )
}
