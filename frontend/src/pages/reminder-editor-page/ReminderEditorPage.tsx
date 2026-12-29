import { useRef, useState } from 'react'
import { generatePath, useLocation, useNavigate, useParams } from 'react-router'
import { type Campaign, useCampaign } from '@/entities/campaigns'
import { type ReminderAudience, useCreateReminder } from '@/entities/dispatch'
import { NotFoundPage } from '@/pages/notfound-page'
import { ApiError } from '@/shared/api'
import { ROUTES } from '@/shared/config'
import { uuid } from '@/shared/lib/uuid'
import { Button } from '@/shared/ui/buttons/blue-button'
import { InputLabel } from '@/shared/ui/fields/input-label'
import { Select } from '@/shared/ui/fields/select'
import { Notification } from '@/shared/ui/notification'
import { MailEditor, MailEditorSkeleton, type MailEditorHandle } from '@/widgets/mail-editor'
import styles from './ReminderEditorPage.module.css'

interface ReminderDraftState {
  name?: string
  subject?: string
  scheduledLocal?: string
  audience?: ReminderAudience
}

const emptyLetter = { htmlBody: '', editorState: null }

function ReminderEditor({ projectId, campaign }: { projectId: number; campaign: Campaign }) {
  const navigate = useNavigate()
  const location = useLocation()
  const initialState = (location.state as ReminderDraftState | null) ?? null
  const editor = useRef<MailEditorHandle>(null)

  const [name, setName] = useState(initialState?.name ?? '')
  const [subject, setSubject] = useState(
    initialState?.subject ?? (campaign.subject ? `Напоминание: ${campaign.subject}`.slice(0, 255) : ''),
  )
  const isIndividual = campaign.sendMode === 'INDIVIDUAL'
  const [scheduledLocal, setScheduledLocal] = useState(initialState?.scheduledLocal ?? '')
  const [audience, setAudience] = useState<ReminderAudience>(
    isIndividual ? (initialState?.audience ?? 'ALL') : 'ALL',
  )
  const effectiveAudience: ReminderAudience = isIndividual ? audience : 'ALL'
  const [feedback, setFeedback] = useState<string>()
  const [idempotencyKey, setIdempotencyKey] = useState(() => uuid())

  const createReminder = useCreateReminder(campaign.id)
  const resetKey = () => setIdempotencyKey(uuid())
  const back = () => navigate(generatePath(ROUTES.PROJECTS.CAMPAIGNS.BASE, { projectId: String(projectId) }))

  const handleSchedule = async () => {
    if (createReminder.isPending) return

    const trimmedName = name.trim()
    const trimmedSubject = subject.trim()
    const scheduledMs = Date.parse(scheduledLocal)

    if (!trimmedName || !trimmedSubject) {
      setFeedback('Заполните название напоминания и тему письма')
      return
    }
    if (trimmedName.length > 255 || trimmedSubject.length > 255) {
      setFeedback('Название и тема не должны превышать 255 символов')
      return
    }
    if (!scheduledLocal || Number.isNaN(scheduledMs) || scheduledMs <= Date.now()) {
      setFeedback('Укажите дату и время отправки в будущем')
      return
    }

    setFeedback(undefined)
    try {
      if (!editor.current) throw new Error('Редактор ещё загружается')
      const { htmlBody } = await editor.current.readContent()
      if (!htmlBody.trim()) {
        setFeedback('Добавьте содержимое письма в редакторе')
        return
      }

      await createReminder.mutateAsync({
        idempotencyKey,
        payload: {
          name: trimmedName,
          subject: trimmedSubject,
          htmlBody,
          scheduledAt: new Date(scheduledMs).toISOString(),
          ...(effectiveAudience === 'NOT_OPENED' ? { audience: 'NOT_OPENED' as const } : {}),
        },
      })
      back()
    } catch (error) {
      if (error instanceof ApiError && error.code === 'REMINDER_AUDIENCE_UNSUPPORTED') {
        setFeedback('Условие «Только не открывшим» доступно только для индивидуальных рассылок')
      } else {
        setFeedback(error instanceof ApiError || error instanceof Error ? error.message : 'Не удалось запланировать напоминание')
      }
    }
  }

  return (
    <MailEditor
      ref={editor}
      startEmpty
      initialContent={emptyLetter}
      feedback={feedback && <Notification type="alert" text={feedback} fullWidth />}
      header={{
        name: `Напоминание · ${campaign.name}`,
        subject: subject || 'Новое напоминание',
        onBack: back,
        backLabel: 'Вернуться к рассылкам',
        onSave: handleSchedule,
        saveLabel: createReminder.isPending ? 'Планируем…' : 'Запланировать напоминание',
        disabled: createReminder.isPending,
      }}
      settings={(
        <div className={styles.settings}>
          <div className={styles.field}>
            <span>Название</span>
            <InputLabel
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setFeedback(undefined)
                resetKey()
              }}
              type="Input"
              placeholder="Например, Напоминание о встрече"
              fullWidth
            />
          </div>
          <div className={styles.field}>
            <span>Тема письма</span>
            <InputLabel
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value)
                setFeedback(undefined)
                resetKey()
              }}
              type="Input"
              placeholder="Введите тему напоминания"
              fullWidth
            />
          </div>
          <label className={styles.field}>
            <span>Дата и время</span>
            <input
              type="datetime-local"
              className={styles.dateInput}
              value={scheduledLocal}
              onChange={(e) => {
                setScheduledLocal(e.target.value)
                setFeedback(undefined)
                resetKey()
              }}
            />
          </label>
          <div className={styles.field}>
            <span>Аудитория</span>
            <Select
              aria-label="Аудитория напоминания"
              value={effectiveAudience}
              disabled={!isIndividual || createReminder.isPending}
              options={
                isIndividual
                  ? [
                      { value: 'ALL', label: 'Всем получателям' },
                      { value: 'NOT_OPENED', label: 'Только не открывшим' },
                    ]
                  : [{ value: 'ALL', label: 'Всем получателям (общее письмо)' }]
              }
              onChange={(e) => {
                setAudience(e.target.value === 'NOT_OPENED' ? 'NOT_OPENED' : 'ALL')
                setFeedback(undefined)
                resetKey()
              }}
            />
          </div>
        </div>
      )}
    />
  )
}

function LoadCampaignAndEdit({ projectId, campaignId }: { projectId: number; campaignId: number }) {
  const { data: campaign, isPending, error, refetch } = useCampaign(campaignId)
  if (isPending) return <MailEditorSkeleton label="Загрузка кампании…" withSettings />
  if (error) {
    return (
      <div>
        <Notification type="alert" text={error.message} fullWidth />
        <Button type="secondary" size="S" label="Повторить" onClick={() => refetch()} />
      </div>
    )
  }
  if (!campaign || campaign.projectId !== projectId) return <NotFoundPage />
  return <ReminderEditor key={campaign.id} projectId={projectId} campaign={campaign} />
}

export function ReminderEditorPage() {
  const params = useParams()
  const projectId = Number(params.projectId)
  const campaignId = Number(params.campaignId)
  if (![projectId, campaignId].every((id) => Number.isSafeInteger(id) && id > 0)) return <NotFoundPage />
  return <LoadCampaignAndEdit projectId={projectId} campaignId={campaignId} />
}
