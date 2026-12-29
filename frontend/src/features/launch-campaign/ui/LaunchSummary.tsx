import styles from './LaunchSummary.module.css'
import clsx from "clsx";
import {useState, type ReactNode} from "react";
import {useUpdateCampaign, type Campaign, type SendMode} from "@/entities/campaigns";
import type {DispatchPreview} from "@/entities/dispatch";
import type {RecipientPreview} from "@/entities/recipients";
import {useSenders} from "@/entities/senders";
import {ApiError} from "@/shared/api";
import {Badge} from "@/shared/ui/badges";
import {Notification} from "@/shared/ui/notification";
import {Button} from "@/shared/ui/buttons/blue-button";
import {InputLabel} from "@/shared/ui/fields/input-label";
import {CheckboxPanel} from "@/shared/ui/fields/radio-panel";
import {Select} from "@/shared/ui/fields/select";
import {Skeleton, SkeletonGroup} from "@/shared/ui/skeleton";
import {formatDate, formatDateTime, formatTime, plural} from "@/shared/lib/format";

export type LaunchMode = 'now' | 'schedule' | 'activity' | 'recipient_tz'

interface LaunchSummaryProps {
  campaign: Campaign
  preview: RecipientPreview
  problems: string[]
  launchError?: string
  launchMode: LaunchMode
  onLaunchModeChange: (mode: LaunchMode) => void
  scheduledAt: string
  minScheduledAt: string
  onScheduledAtChange: (value: string) => void
  minDate: string
  activityDate: string
  activityTimeZone: string
  activityStandardTime: string
  onActivityDateChange: (value: string) => void
  onActivityTimeZoneChange: (value: string) => void
  onActivityStandardTimeChange: (value: string) => void
  recipientTzDate: string
  recipientTzLocalTime: string
  onRecipientTzDateChange: (value: string) => void
  onRecipientTzLocalTimeChange: (value: string) => void
  scheduleError?: string
  dispatchPreview?: DispatchPreview
  isPreviewLoading?: boolean
  onTestSend: () => void
  onOpenEditor?: () => void
}

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Moscow'

const BASE_TIMEZONES = [
  {value: 'Europe/Kaliningrad', label: 'Калининград (UTC+2)'},
  {value: 'Europe/Moscow', label: 'Москва (UTC+3)'},
  {value: 'Europe/Samara', label: 'Самара (UTC+4)'},
  {value: 'Asia/Yekaterinburg', label: 'Екатеринбург (UTC+5)'},
  {value: 'Asia/Omsk', label: 'Омск (UTC+6)'},
  {value: 'Asia/Novosibirsk', label: 'Новосибирск (UTC+7)'},
  {value: 'Asia/Krasnoyarsk', label: 'Красноярск (UTC+7)'},
  {value: 'Asia/Irkutsk', label: 'Иркутск (UTC+8)'},
  {value: 'Asia/Yakutsk', label: 'Якутск (UTC+9)'},
  {value: 'Asia/Vladivostok', label: 'Владивосток (UTC+10)'},
  {value: 'Asia/Magadan', label: 'Магадан (UTC+11)'},
  {value: 'Asia/Kamchatka', label: 'Камчатка (UTC+12)'},
]

const TIMEZONE_OPTIONS = BASE_TIMEZONES.some(tz => tz.value === browserTimeZone)
  ? BASE_TIMEZONES
  : [{value: browserTimeZone, label: `Локальный (${browserTimeZone})`}, ...BASE_TIMEZONES]

const sendModeLabels: Record<SendMode, string> = {
  COMMON: 'Общее письмо',
  INDIVIDUAL: 'Индивидуальные письма',
}

export const LaunchSummary = ({
  campaign,
  preview,
  problems,
  launchError,
  launchMode,
  onLaunchModeChange,
  scheduledAt,
  minScheduledAt,
  onScheduledAtChange,
  minDate,
  activityDate,
  activityTimeZone,
  activityStandardTime,
  onActivityDateChange,
  onActivityTimeZoneChange,
  onActivityStandardTimeChange,
  recipientTzDate,
  recipientTzLocalTime,
  onRecipientTzDateChange,
  onRecipientTzLocalTimeChange,
  scheduleError,
  dispatchPreview,
  isPreviewLoading = false,
  onTestSend,
  onOpenEditor,
}: LaunchSummaryProps) => {
  const {data: senders = [], isLoading: isSendersLoading} = useSenders(campaign.projectId)
  const updateCampaign = useUpdateCampaign(campaign.id)
  const [senderError, setSenderError] = useState<string>()
  const count = preview.acceptedCount
  const isIndividual = campaign.sendMode === 'INDIVIDUAL'

  const sendersOptions = [
    {value: '', label: 'Выберите отправителя'},
    ...senders.map(({id, displayName, email}) => ({
      value: String(id),
      label: displayName ? `${displayName} <${email}>` : email,
    })),
  ]

  const handleSenderChange = async (value: string) => {
    setSenderError(undefined)
    try {
      await updateCampaign.mutateAsync({
        name: campaign.name,
        subject: campaign.subject,
        htmlBody: campaign.htmlBody,
        editorState: campaign.editorState,
        sendMode: campaign.sendMode,
        senderId: value ? Number(value) : null,
      })
    } catch (error) {
      setSenderError(error instanceof ApiError ? error.message : 'Не удалось сохранить отправителя')
    }
  }

  const senderValue: ReactNode = isSendersLoading
    ? (
      <SkeletonGroup label="Загрузка отправителей…">
        <Skeleton variant="rect" width="100%" height={40} />
      </SkeletonGroup>
    )
    : senders.length > 0
      ? (
        <Select
          aria-label="Отправитель"
          className={styles.senderSelect}
          options={sendersOptions}
          value={campaign.senderId == null ? '' : String(campaign.senderId)}
          disabled={updateCampaign.isPending}
          onChange={(e) => void handleSenderChange(e.currentTarget.value)}
        />
      )
      : 'В проекте нет отправителей'

  const rows: {label: string, value: ReactNode, error?: boolean, control?: boolean}[] = [
    {
      label: 'Отправитель',
      value: senderValue,
      error: campaign.senderId == null,
      control: isSendersLoading || senders.length > 0,
    },
    {
      label: 'Тема письма',
      value: campaign.subject?.trim() || 'Не заполнена',
      error: !campaign.subject?.trim(),
    },
    {label: 'Режим', value: sendModeLabels[campaign.sendMode]},
    {
      label: 'Получатели',
      value: count > 0 ? `${count} ${plural(count, ['сотрудник', 'сотрудника', 'сотрудников'])}` : '0',
      error: count === 0,
    },
    {label: 'Последний расчёт', value: `${formatDate(preview.calculatedAt)}, ${formatTime(preview.calculatedAt)}`},
  ]

  const modeOptions: {name: string; description: string; value: LaunchMode; disabled?: boolean}[] = [
    {
      name: 'Отправить сейчас',
      description: 'Поставим письма в очередь сразу после запуска',
      value: 'now',
    },
    {
      name: 'В заданное время',
      description: 'Единая дата и время отправки для всех получателей',
      value: 'schedule',
    },
    {
      name: 'По активности получателей',
      description: isIndividual
        ? 'Подберём время по предыдущим открытиям. Если истории нет, отправим письмо при старте кампании'
        : 'Доступно только для индивидуальных писем',
      value: 'activity',
      disabled: !isIndividual,
    },
    {
      name: 'По часовому поясу получателя',
      description: isIndividual
        ? 'Отправим в указанное местное время каждого получателя (например, в 12:00 по городу)'
        : 'Доступно только для индивидуальных писем',
      value: 'recipient_tz',
      disabled: !isIndividual,
    },
  ]

  return (
    <div className={styles.main}>
      <h3 className={styles.title}>Проверьте перед отправкой</h3>

      {launchError && <Notification type="alert" text={launchError} fullWidth/>}
      {senderError && <Notification type="alert" text={senderError} fullWidth/>}
      {problems.map(problem => <Notification key={problem} type="alert" text={problem} fullWidth/>)}

      <dl className={styles.rows}>
        {
          rows.map(row => (
            <div key={row.label} className={clsx(styles.row, row.control && styles.rowControl)}>
              <dt>{row.label}</dt>
              <dd className={clsx(row.error && !row.control && styles.error, row.control && styles.controlCell)}>
                {row.value}
              </dd>
            </div>
          ))
        }
      </dl>

      <div className={styles.scheduleSection}>
        <CheckboxPanel
          title="Когда отправить"
          checkBoxGroup="launch-mode"
          values={modeOptions}
          currentValue={launchMode}
          setValue={onLaunchModeChange}
        />

        {
          launchMode === 'schedule' &&
          <div className={styles.schedulePicker}>
            <InputLabel
              type="Input"
              inputType="datetime-local"
              label="Дата и время отправки"
              value={scheduledAt}
              min={minScheduledAt}
              onChange={(e) => onScheduledAtChange(e.target.value)}
              error={scheduleError}
              fullWidth
            />
            <p className={styles.scheduleHint}>Используется локальное время ({browserTimeZone})</p>
          </div>
        }

        {
          launchMode === 'activity' &&
          <div className={styles.schedulePicker}>
            <div className={styles.scheduleGrid}>
              <InputLabel
                type="Input"
                inputType="date"
                label="Дата отправки"
                value={activityDate}
                min={minDate}
                onChange={(e) => onActivityDateChange(e.target.value)}
                fullWidth
              />
              <InputLabel
                type="Input"
                inputType="time"
                label="Резервное время"
                value={activityStandardTime}
                onChange={(e) => onActivityStandardTimeChange(e.target.value)}
                fullWidth
              />
              <div className={styles.scheduleGridFull}>
                <Select
                  aria-label="Часовой пояс кампании"
                  options={TIMEZONE_OPTIONS}
                  value={activityTimeZone}
                  onChange={(e) => onActivityTimeZoneChange(e.target.value)}
                />
              </div>
            </div>
            {scheduleError && <Notification type="alert" text={scheduleError} fullWidth/>}
            <p className={styles.scheduleHint}>
              Час активности считается в часовом поясе каждого сотрудника. Если расчётное время прошло или выходит за дату, используется резервное время.
            </p>
          </div>
        }

        {
          launchMode === 'recipient_tz' &&
          <div className={styles.schedulePicker}>
            <div className={styles.scheduleGrid}>
              <InputLabel
                type="Input"
                inputType="date"
                label="Дата отправки"
                value={recipientTzDate}
                min={minDate}
                onChange={(e) => onRecipientTzDateChange(e.target.value)}
                fullWidth
              />
              <InputLabel
                type="Input"
                inputType="time"
                label="Местное время получателя"
                value={recipientTzLocalTime}
                onChange={(e) => onRecipientTzLocalTimeChange(e.target.value)}
                fullWidth
              />
            </div>
            {scheduleError && <Notification type="alert" text={scheduleError} fullWidth/>}
            <p className={styles.scheduleHint}>
              Например, в 12:00 по часовому поясу города каждого получателя.
            </p>
          </div>
        }
      </div>

      {isPreviewLoading && (
        <SkeletonGroup label="Проверяем загрузку очереди…">
          <Skeleton variant="rect" width="100%" height={36} />
        </SkeletonGroup>
      )}

      {dispatchPreview && (
        <>
          <div className={styles.previewMeta}>
            <Badge
              color={dispatchPreview.priority === 'HIGH' ? 'blue' : 'gray'}
              text={dispatchPreview.priority === 'HIGH' ? 'Высокий приоритет очереди' : 'Низкий приоритет очереди'}
            />
            {dispatchPreview.estimatedFinishAt && (
              <span>Ориентировочное завершение: {formatDateTime(dispatchPreview.estimatedFinishAt)}</span>
            )}
          </div>
          {dispatchPreview.warnings.map((warning) => (
            <Notification key={warning.code} type="info" text={warning.message} fullWidth/>
          ))}
        </>
      )}

      {
        problems.length === 0 &&
        <Notification type="info" text="Перед отправкой адресаты и переменные проверятся заново" fullWidth/>
      }

      <div className={styles.actions}>
        <Button
          type="secondary"
          size="S"
          label="Отправить тестовое письмо"
          onClick={onTestSend}
        />
        {
          onOpenEditor &&
          <Button
            type="ghost"
            size="S"
            label="Открыть редактор"
            onClick={onOpenEditor}
          />
        }
      </div>
    </div>
  )
}
