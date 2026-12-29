import {useState} from 'react'
import {generatePath, useNavigate} from 'react-router'
import type {SendMode} from '@/entities/campaigns'
import {
  getDispatchStatusColor,
  getDispatchStatusLabel,
  getReminderAudienceLabel,
  type ReminderAudience,
  useCampaignReminders,
  useCancelSeries,
  useCreateReminder,
} from '@/entities/dispatch'
import {useTemplate, useTemplates} from '@/entities/template'
import {ApiError} from '@/shared/api'
import {EditIcon, PlusIcon} from '@/shared/assets/icons'
import {ROUTES} from '@/shared/config'
import {formatDateTime} from '@/shared/lib/format'
import {uuid} from '@/shared/lib/uuid'
import {Badge} from '@/shared/ui/badges'
import {Button} from '@/shared/ui/buttons/blue-button'
import {InputLabel} from '@/shared/ui/fields/input-label'
import {Select} from '@/shared/ui/fields/select'
import {Notification} from '@/shared/ui/notification'
import {Skeleton, SkeletonGroup} from '@/shared/ui/skeleton'
import {Switch} from '@/shared/ui/switch'
import styles from './RemindersTab.module.css'

interface RemindersTabProps {
  projectId: number
  campaignId: number
  campaignSubject: string
  campaignSendMode: SendMode
  onClose: () => void
}

type ContentMode = 'Текст письма' | 'Из шаблона'
const CONTENT_MODES: ContentMode[] = ['Текст письма', 'Из шаблона']

type AudienceOption = 'Всем получателям' | 'Только не открывшим'
const AUDIENCE_OPTIONS: AudienceOption[] = ['Всем получателям', 'Только не открывшим']

const getReminderErrorMessage = (error: unknown) => {
  if (!(error instanceof ApiError)) return 'Не удалось создать напоминание'
  if (error.code === 'REMINDER_AUDIENCE_UNSUPPORTED') {
    return 'Условие «Только не открывшим» доступно только для индивидуальных рассылок'
  }
  return error.message
}

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

const plainTextToHtml = (text: string) =>
  text
    .trim()
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replaceAll('\n', '<br/>')}</p>`)
    .join('')

export const RemindersTab = ({projectId, campaignId, campaignSubject, campaignSendMode, onClose}: RemindersTabProps) => {
  const navigate = useNavigate()
  const {data: reminders = [], isLoading, error, refetch} = useCampaignReminders(campaignId)
  const {data: templates = [], isLoading: isTemplatesLoading} = useTemplates(projectId, 'all')
  const createReminder = useCreateReminder(campaignId)
  const cancelSeries = useCancelSeries(campaignId)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isCancelConfirm, setIsCancelConfirm] = useState(false)
  const [contentMode, setContentMode] = useState<ContentMode>('Текст письма')
  const [name, setName] = useState('')
  const [subject, setSubject] = useState(campaignSubject ? `Напоминание: ${campaignSubject}`.slice(0, 255) : '')
  const [plainText, setPlainText] = useState('Напоминаем о нашем письме.')
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [scheduledLocal, setScheduledLocal] = useState('')
  const [audience, setAudience] = useState<ReminderAudience>('ALL')
  const [formError, setFormError] = useState<string>()
  const [seriesResult, setSeriesResult] = useState<string>()
  const [idempotencyKey, setIdempotencyKey] = useState(() => uuid())
  const isIndividual = campaignSendMode === 'INDIVIDUAL'
  const effectiveAudience: ReminderAudience = isIndividual ? audience : 'ALL'

  const templateIdNum = Number(selectedTemplateId)
  const {data: selectedTemplate, isFetching: isTemplateFetching} = useTemplate(
    Number.isSafeInteger(templateIdNum) && templateIdNum > 0 ? templateIdNum : 0,
  )

  const resetKey = () => setIdempotencyKey(uuid())

  const openVisualEditor = () => {
    onClose()
    navigate(
      generatePath(ROUTES.PROJECTS.CAMPAIGNS.REMINDER_NEW, {
        projectId: String(projectId),
        campaignId: String(campaignId),
      }),
      {
        state: {
          name,
          subject,
          scheduledLocal,
          audience: effectiveAudience,
        },
      },
    )
  }

  const handleCreate = () => {
    if (createReminder.isPending) return

    const trimmedName = name.trim()
    const trimmedSubject = subject.trim()
    const scheduledMs = Date.parse(scheduledLocal)

    if (!trimmedName || !trimmedSubject) {
      setFormError('Заполните название напоминания и тему письма')
      return
    }
    if (trimmedName.length > 255 || trimmedSubject.length > 255) {
      setFormError('Название и тема не должны превышать 255 символов')
      return
    }

    if (contentMode === 'Текст письма' && !plainText.trim()) {
      setFormError('Введите текст напоминания')
      return
    }
    if (contentMode === 'Из шаблона' && (!selectedTemplateId || !selectedTemplate?.htmlBody.trim())) {
      setFormError('Выберите шаблон для напоминания')
      return
    }

    const htmlBody = contentMode === 'Текст письма'
      ? plainTextToHtml(plainText)
      : selectedTemplate!.htmlBody

    if (!scheduledLocal || Number.isNaN(scheduledMs) || scheduledMs <= Date.now()) {
      setFormError('Укажите дату и время отправки в будущем')
      return
    }

    setFormError(undefined)
    createReminder.mutate(
      {
        idempotencyKey,
        payload: {
          name: trimmedName,
          subject: trimmedSubject,
          htmlBody,
          scheduledAt: new Date(scheduledMs).toISOString(),
          ...(effectiveAudience === 'NOT_OPENED' ? {audience: 'NOT_OPENED' as const} : {}),
        },
      },
      {
        onSuccess: () => {
          setName('')
          setScheduledLocal('')
          setIsFormOpen(false)
          resetKey()
        },
      },
    )
  }

  const handleCancelSeries = () => {
    if (cancelSeries.isPending) return
    setSeriesResult(undefined)
    cancelSeries.mutate(undefined, {
      onSuccess: (res) => {
        setIsCancelConfirm(false)
        setSeriesResult(
          res.affectedDispatches.length > 0
            ? `Отменено запусков в серии: ${res.affectedDispatches.length}`
            : 'Активных или запланированных запусков в серии нет',
        )
      },
    })
  }

  const hasActiveReminders = reminders.some(
    (r) => r.status === 'SCHEDULED' || r.status === 'QUEUED' || r.status === 'SENDING',
  )

  return (
    <div className={styles.section}>
      <div className={styles.toolbar}>
        <div className={styles.actions}>
          {!isFormOpen && (
            <>
              <Button
                type="primary"
                size="S"
                icon={<PlusIcon/>}
                label="Добавить напоминание"
                onClick={() => setIsFormOpen(true)}
              />
              <Button
                type="secondary"
                size="S"
                icon={<EditIcon/>}
                label="Собрать в редакторе"
                onClick={openVisualEditor}
              />
            </>
          )}
          {hasActiveReminders && !isCancelConfirm && (
            <Button
              type="secondary"
              size="S"
              label="Отменить серию"
              onClick={() => setIsCancelConfirm(true)}
            />
          )}
        </div>
      </div>

      {seriesResult && <Notification type="info" text={seriesResult} fullWidth/>}

      {isCancelConfirm && (
        <div className={styles.confirmBox}>
          <p className={styles.cardMeta}>
            Все запланированные напоминания и ожидающие письма серии будут отменены.
          </p>
          {cancelSeries.isError && (
            <Notification
              type="alert"
              text={cancelSeries.error instanceof ApiError ? cancelSeries.error.message : 'Не удалось отменить серию'}
              fullWidth
            />
          )}
          <div className={styles.actions}>
            <Button
              type="primary"
              size="S"
              label={cancelSeries.isPending ? 'Отменяем…' : 'Подтвердить отмену серии'}
              disabled={cancelSeries.isPending}
              onClick={handleCancelSeries}
            />
            <Button
              type="secondary"
              size="S"
              label="Назад"
              disabled={cancelSeries.isPending}
              onClick={() => setIsCancelConfirm(false)}
            />
          </div>
        </div>
      )}

      {isFormOpen && (
        <div className={styles.form}>
          <InputLabel
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setFormError(undefined)
              resetKey()
            }}
            type="Input"
            label="Название напоминания"
            placeholder="Например, Напоминание о встрече"
            disabled={createReminder.isPending}
            fullWidth
          />
          <InputLabel
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value)
              setFormError(undefined)
              resetKey()
            }}
            type="Input"
            label="Тема письма"
            placeholder="Тема напоминания"
            disabled={createReminder.isPending}
            fullWidth
          />

          <div className={styles.fieldGroup}>
            <span>Содержимое письма</span>
            <Switch
              options={CONTENT_MODES}
              state={contentMode}
              setState={(mode) => {
                setContentMode(mode as ContentMode)
                setFormError(undefined)
                resetKey()
              }}
            />
          </div>

          {contentMode === 'Текст письма' ? (
            <InputLabel
              value={plainText}
              onChange={(e) => {
                setPlainText(e.target.value)
                setFormError(undefined)
                resetKey()
              }}
              type="TextArea"
              label="Текст напоминания"
              placeholder="Напишите обычный текст — абзацы оформятся автоматически"
              disabled={createReminder.isPending}
              fullWidth
            />
          ) : (
            <div className={styles.fieldGroup}>
              <span>Шаблон письма</span>
              <Select
                options={[
                  {value: '', label: isTemplatesLoading ? 'Загружаем шаблоны…' : 'Выберите шаблон'},
                  ...templates.map((t) => ({value: String(t.id), label: t.name})),
                ]}
                value={selectedTemplateId}
                onChange={(e) => {
                  setSelectedTemplateId(e.currentTarget.value)
                  setFormError(undefined)
                  resetKey()
                }}
                disabled={createReminder.isPending || isTemplatesLoading}
              />
              {isTemplateFetching && !selectedTemplate && (
                <SkeletonGroup label="Загружаем предпросмотр…" className={styles.templatePreview}>
                  <Skeleton variant="rect" width="100%" height="100%" />
                </SkeletonGroup>
              )}
              {selectedTemplate && (
                <div className={styles.templatePreview}>
                  <iframe
                    className={styles.templateFrame}
                    title="Предпросмотр шаблона"
                    sandbox=""
                    referrerPolicy="no-referrer"
                    srcDoc={selectedTemplate.htmlBody}
                  />
                </div>
              )}
            </div>
          )}

          <div className={styles.fieldGroup}>
            <span>Кому отправить</span>
            {isIndividual ? (
              <>
                <Switch
                  options={AUDIENCE_OPTIONS}
                  state={audience === 'NOT_OPENED' ? 'Только не открывшим' : 'Всем получателям'}
                  setState={(option) => {
                    setAudience(option === 'Только не открывшим' ? 'NOT_OPENED' : 'ALL')
                    setFormError(undefined)
                    resetKey()
                  }}
                />
                {audience === 'NOT_OPENED' && (
                  <p className={styles.cardMeta}>
                    Отправится сотрудникам, чьё исходное письмо принял SMTP и у которых к моменту напоминания нет открытия или перехода по ссылке.
                  </p>
                )}
              </>
            ) : (
              <p className={styles.cardMeta}>Для общих писем напоминание отправляется всем получателям рассылки.</p>
            )}
          </div>

          <label className={styles.fieldGroup}>
            Дата и время отправки
            <input
              type="datetime-local"
              className={styles.dateInput}
              value={scheduledLocal}
              onChange={(e) => {
                setScheduledLocal(e.target.value)
                setFormError(undefined)
                resetKey()
              }}
              disabled={createReminder.isPending}
            />
          </label>
          {formError && <Notification type="alert" text={formError} fullWidth/>}
          {createReminder.isError && (
            <Notification
              type="alert"
              text={getReminderErrorMessage(createReminder.error)}
              fullWidth
            />
          )}
          <div className={styles.actions}>
            <Button
              type="primary"
              size="S"
              label={createReminder.isPending ? 'Планируем…' : 'Запланировать напоминание'}
              disabled={createReminder.isPending}
              onClick={handleCreate}
            />
            <Button
              type="secondary"
              size="S"
              icon={<EditIcon/>}
              label="Собрать в редакторе"
              disabled={createReminder.isPending}
              onClick={openVisualEditor}
            />
            <Button
              type="secondary"
              size="S"
              label="Отмена"
              disabled={createReminder.isPending}
              onClick={() => setIsFormOpen(false)}
            />
          </div>
        </div>
      )}

      {isLoading && (
        <SkeletonGroup label="Загружаем напоминания…" className={styles.list}>
          {Array.from({length: 2}, (_, index) => (
            <div key={index} className={styles.card} aria-hidden="true">
              <div className={styles.cardTop}>
                <Skeleton width="58%" height={16} />
                <Skeleton width={92} height={24} variant="pill" />
              </div>
              <Skeleton width="72%" height={14} />
              <Skeleton width="48%" height={14} />
            </div>
          ))}
        </SkeletonGroup>
      )}

      {error && (
        <div className={styles.state}>
          <p>Не удалось загрузить напоминания</p>
          <Button type="secondary" size="S" label="Повторить" onClick={() => refetch()}/>
        </div>
      )}

      {!isLoading && !error && reminders.length === 0 && (
        <p className={styles.state}>Напоминаний для этой рассылки пока нет.</p>
      )}

      {!isLoading && !error && reminders.length > 0 && (
        <div className={styles.list}>
          {reminders.map((reminder) => (
            <div key={reminder.campaignId} className={styles.card}>
              <div className={styles.cardTop}>
                <p className={styles.cardTitle}>{reminder.name}</p>
                <Badge
                  color={getDispatchStatusColor(reminder.status)}
                  text={getDispatchStatusLabel(reminder.status)}
                />
              </div>
              <p className={styles.cardMeta}>Тема: {reminder.subject}</p>
              <p className={styles.cardMeta}>Аудитория: {getReminderAudienceLabel(reminder.audience)}</p>
              <p className={styles.cardMeta}>Запланировано: {formatDateTime(reminder.scheduledAt)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
