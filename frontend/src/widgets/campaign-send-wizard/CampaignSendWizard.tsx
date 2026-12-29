import styles from './CampaignSendWizard.module.css'
import {useEffect, useState} from "react";
import {generatePath, useNavigate} from "react-router";
import {ROUTES} from "@/shared/config";
import {Modal} from "@/shared/ui/modal";
import {NavMenuButtons} from "@/shared/ui/nav-menu";
import {Button} from "@/shared/ui/buttons/blue-button";
import {Skeleton, SkeletonGroup, SkeletonRows, type SkeletonRowConfig} from "@/shared/ui/skeleton";
import {useCampaign, type Campaign} from "@/entities/campaigns";
import {type DispatchPreviewRequest, type ScheduleRequest, useDispatchPreview} from "@/entities/dispatch";
import {useRecipientPreview} from "@/entities/recipients";
import {useDebouncedValue} from "@/shared/lib/use-debounce";
import {countSelected, sameSelection, SelectRecipients, useRecipientSelection} from "@/features/select-recipients";
import {RecipientsPreview, usePreviewExpiry} from "@/features/check-recipients";
import {getLaunchProblems, LaunchSummary, useLaunch, type LaunchMode} from "@/features/launch-campaign";
import {CreateTestMessageModal} from "@/features/create-test-message";

interface CampaignSendWizardProps {
  onClose: () => void
  campaign: Campaign
  onLaunched: (dispatchId: string) => void
}

const STEP_RECIPIENTS = '1. Адресаты'
const STEP_REVIEW = '2. Проверка'
const STEP_LAUNCH = '3. Запуск'

const WIZARD_SKELETON_ROWS: readonly SkeletonRowConfig[] = [
  {primaryWidth: '52%', leadingBox: true},
  {primaryWidth: '64%', leadingBox: true, indent: 1},
  {primaryWidth: '46%', leadingBox: true, indent: 1},
  {primaryWidth: '58%', leadingBox: true},
  {primaryWidth: '42%', leadingBox: true, indent: 1},
]

const toLocalDateInput = (date: Date) => {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const tomorrowDateInput = () => {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  return toLocalDateInput(date)
}

const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/

const toLocalDateTimeInput = (date: Date) => {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const defaultScheduledAt = () => {
  const date = new Date(Date.now() + 60 * 60 * 1000)
  date.setMinutes(Math.ceil(date.getMinutes() / 5) * 5, 0, 0)
  return toLocalDateTimeInput(date)
}

export const CampaignSendWizard = ({onClose, campaign, onLaunched}: CampaignSendWizardProps) => {
  const navigate = useNavigate()
  const {data: freshCampaign} = useCampaign(campaign.id)
  const currentCampaign = freshCampaign ?? campaign
  const {selection, dispatch, isLoading, isError, refetch, isDirty, save, saveAsync, isSaving, saveError, saveErrorMessage} =
    useRecipientSelection(currentCampaign.id)
  const preview = useRecipientPreview(currentCampaign.id)
  const result = preview.data
  const {isExpired, markExpired} = usePreviewExpiry(result)

  const isOutdated = Boolean(result && preview.variables && !sameSelection(preview.variables, selection))
  const canReview = currentCampaign.status === 'DRAFT' && !isLoading && !isError
  const canProceedAfterSave = canReview && Boolean(result?.acceptedCount) && !isExpired && !isOutdated
  const canLaunchStep = canProceedAfterSave && !isDirty && !isSaving

  const launch = useLaunch(currentCampaign.id, result?.previewId)
  const problems = result ? getLaunchProblems(currentCampaign, result, {isExpired, isOutdated}) : []

  const [step, setStep] = useState(STEP_RECIPIENTS)
  const [isTestOpen, setIsTestOpen] = useState(false)
  const [launchMode, setLaunchMode] = useState<LaunchMode>('now')
  const [scheduledAt, setScheduledAt] = useState<string>(() => defaultScheduledAt())
  const [activityDate, setActivityDate] = useState<string>(() => toLocalDateInput(new Date()))
  const [activityTimeZone, setActivityTimeZone] = useState<string>(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Moscow',
  )
  const [activityStandardTime, setActivityStandardTime] = useState<string>('15:00')
  const [recipientTzDate, setRecipientTzDate] = useState<string>(() => tomorrowDateInput())
  const [recipientTzLocalTime, setRecipientTzLocalTime] = useState<string>('12:00')
  const [nowMs, setNowMs] = useState(() => Date.now())

  const effectiveLaunchMode: LaunchMode =
    currentCampaign.sendMode !== 'INDIVIDUAL' && (launchMode === 'activity' || launchMode === 'recipient_tz')
      ? 'now'
      : launchMode

  useEffect(() => {
    if (effectiveLaunchMode !== 'schedule') return
    const timer = setInterval(() => setNowMs(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [effectiveLaunchMode])

  const todayDate = toLocalDateInput(new Date(nowMs))

  const scheduleError = (() => {
    if (effectiveLaunchMode === 'schedule') {
      if (!scheduledAt) return 'Укажите дату и время отправки'
      if (Number.isNaN(Date.parse(scheduledAt)) || new Date(scheduledAt).getTime() <= nowMs) {
        return 'Время отправки должно быть в будущем'
      }
      return undefined
    }
    if (effectiveLaunchMode === 'activity') {
      if (!activityDate) return 'Укажите дату отправки'
      if (activityDate < todayDate) return 'Дата отправки не может быть в прошлом'
      if (!TIME_RE.test(activityStandardTime)) return 'Укажите резервное время в формате ЧЧ:ММ'
      if (!activityTimeZone) return 'Выберите часовой пояс'
      return undefined
    }
    if (effectiveLaunchMode === 'recipient_tz') {
      if (!recipientTzDate) return 'Укажите дату отправки'
      if (recipientTzDate < todayDate) return 'Дата отправки не может быть в прошлом'
      if (!TIME_RE.test(recipientTzLocalTime)) return 'Укажите местное время в формате ЧЧ:ММ'
      return undefined
    }
    return undefined
  })()

  const scheduleRequest: ScheduleRequest | undefined = (() => {
    if (scheduleError) return undefined
    if (effectiveLaunchMode === 'schedule') return {scheduledAt: new Date(scheduledAt).toISOString()}
    if (effectiveLaunchMode === 'activity') {
      return {
        mode: 'ACTIVITY',
        sendDate: activityDate,
        timeZone: activityTimeZone,
        standardTime: activityStandardTime,
      }
    }
    if (effectiveLaunchMode === 'recipient_tz') {
      return {
        mode: 'RECIPIENT_TZ',
        sendDate: recipientTzDate,
        localTime: recipientTzLocalTime,
      }
    }
    return undefined
  })()

  const rawPreviewRequest: DispatchPreviewRequest | null =
    step === STEP_LAUNCH && canLaunchStep && problems.length === 0 && !scheduleError
      ? (scheduleRequest ?? {mode: 'IMMEDIATE'})
      : null
  const debouncedPreviewKey = useDebouncedValue(rawPreviewRequest ? JSON.stringify(rawPreviewRequest) : '', 400)
  const debouncedPreviewRequest = debouncedPreviewKey
    ? (JSON.parse(debouncedPreviewKey) as DispatchPreviewRequest)
    : null
  const dispatchPreview = useDispatchPreview(
    currentCampaign.id,
    debouncedPreviewRequest,
    Boolean(debouncedPreviewRequest),
  )

  const handleLaunchModeChange = (mode: LaunchMode) => {
    const now = Date.now()
    setNowMs(now)
    setLaunchMode(mode)
    launch.resetErrors()
    if (mode === 'schedule' && (!scheduledAt || Number.isNaN(Date.parse(scheduledAt)) || new Date(scheduledAt).getTime() <= now)) {
      setScheduledAt(defaultScheduledAt())
    }
  }

  const calculate = () => {
    if (!canReview || preview.isPending) return
    setStep(STEP_REVIEW)
    preview.mutate(selection)
  }

  const goTo = (target: string) => {
    if (target === STEP_REVIEW && preview.isIdle) {
      calculate()
      return
    }
    if (target === STEP_LAUNCH && !canLaunchStep) return
    setStep(target)
  }

  const saveAndLaunch = async () => {
    if (!canProceedAfterSave || isSaving) return
    try {
      await saveAsync()
      setStep(STEP_LAUNCH)
    } catch {
      // Ошибка сохранения уже отображается через saveErrorMessage
    }
  }

  const renderStep = () => {
    if (currentCampaign.status !== 'DRAFT') return <p className={styles.state}>Рассылка больше не черновик</p>

    // пока сохранённый выбор не загружен, не даём кликать: иначе reset затрёт клики пользователя
    if (isLoading) return (
      <SkeletonGroup label="Загружаем сохранённый выбор…" className={styles.skeletonStep}>
        <div className={styles.skeletonTabs} aria-hidden="true">
          <Skeleton width={116} height={24} variant="pill" />
          <Skeleton width={88} height={24} variant="pill" />
          <Skeleton width={104} height={24} variant="pill" />
        </div>
        <div className={styles.skeletonCity} aria-hidden="true">
          <Skeleton width={180} height={14} />
          <Skeleton width="100%" height={44} variant="rect" />
        </div>
        <Skeleton width="100%" height={44} variant="rect" />
        <SkeletonRows bordered rows={WIZARD_SKELETON_ROWS} />
      </SkeletonGroup>
    )

    if (isError) return (
      <div className={styles.state}>
        <p>Не удалось загрузить выбор адресатов</p>
        <Button type="secondary" size="S" label="Повторить" onClick={() => refetch()}/>
      </div>
    )

    if (step === STEP_RECIPIENTS) return (
      <SelectRecipients
        projectId={currentCampaign.projectId}
        selection={selection}
        dispatch={dispatch}
      />
    )

    if (step === STEP_REVIEW) return (
      <RecipientsPreview
        campaignId={currentCampaign.id}
        preview={result}
        isCalculating={preview.isPending}
        error={preview.error}
        isExpired={isExpired}
        isOutdated={isOutdated}
        onRecalculate={calculate}
        onExpired={markExpired}
      />
    )

    if (!result) return <p className={styles.state}>Сначала рассчитайте состав на шаге «Проверка»</p>

    return (
      <LaunchSummary
        campaign={currentCampaign}
        preview={result}
        problems={problems}
        launchError={launch.error}
        launchMode={effectiveLaunchMode}
        onLaunchModeChange={handleLaunchModeChange}
        scheduledAt={scheduledAt}
        minScheduledAt={toLocalDateTimeInput(new Date(nowMs))}
        onScheduledAtChange={(value) => {
          setNowMs(Date.now())
          setScheduledAt(value)
          launch.resetErrors()
        }}
        minDate={todayDate}
        activityDate={activityDate}
        activityTimeZone={activityTimeZone}
        activityStandardTime={activityStandardTime}
        onActivityDateChange={(value) => {
          setActivityDate(value)
          launch.resetErrors()
        }}
        onActivityTimeZoneChange={(value) => {
          setActivityTimeZone(value)
          launch.resetErrors()
        }}
        onActivityStandardTimeChange={(value) => {
          setActivityStandardTime(value)
          launch.resetErrors()
        }}
        recipientTzDate={recipientTzDate}
        recipientTzLocalTime={recipientTzLocalTime}
        onRecipientTzDateChange={(value) => {
          setRecipientTzDate(value)
          launch.resetErrors()
        }}
        onRecipientTzLocalTimeChange={(value) => {
          setRecipientTzLocalTime(value)
          launch.resetErrors()
        }}
        scheduleError={scheduleError}
        dispatchPreview={dispatchPreview.data}
        isPreviewLoading={dispatchPreview.isFetching && !dispatchPreview.data}
        onTestSend={() => setIsTestOpen(true)}
        onOpenEditor={() => {
          onClose()
          navigate(generatePath(ROUTES.PROJECTS.CAMPAIGNS.EDITOR, {
            projectId: String(currentCampaign.projectId),
            campaignId: String(currentCampaign.id),
          }))
        }}
      />
    )
  }

  const renderFooter = () => {
    if (!canReview) return null

    const saveButton = (
      <Button
        type="primary"
        size="M"
        label={isSaving ? 'Сохраняем…' : 'Сохранить выбор'}
        disabled={!isDirty || isSaving}
        onClick={save}
      />
    )

    if (step === STEP_RECIPIENTS) return (
      <Modal.Footer>
        <p className={styles.note}>
          Выбрано: {countSelected(selection)}
          {saveError && <span className={styles.error}> · {saveErrorMessage}</span>}
          {!isDirty && !saveError && <span> · Сохранено</span>}
        </p>
        <Button
          type="secondary"
          size="M"
          label={isSaving ? 'Сохраняем…' : 'Сохранить выбор'}
          disabled={!isDirty || isSaving}
          onClick={save}
        />
        <Button
          type="primary"
          size="M"
          label="Рассчитать"
          disabled={preview.isPending}
          onClick={calculate}
        />
      </Modal.Footer>
    )

    if (step === STEP_REVIEW) return (
      <Modal.Footer>
        <p className={styles.note}>
          {isDirty
            ? (canProceedAfterSave
              ? 'Выбор не сохранён — сохранится при переходе к запуску'
              : 'Сохраните выбор перед запуском')
            : 'Выбор адресатов сохранён'}
          {saveError && <span className={styles.error}> · {saveErrorMessage}</span>}
        </p>
        <Button type="secondary" size="M" label="Назад к выбору" onClick={() => setStep(STEP_RECIPIENTS)}/>
        {(isDirty || isSaving) && canProceedAfterSave ? (
          <Button
            type="primary"
            size="M"
            label={isSaving ? 'Сохраняем…' : 'Сохранить и перейти к запуску'}
            disabled={isSaving}
            onClick={() => void saveAndLaunch()}
          />
        ) : isDirty || isSaving ? saveButton : (
          <Button
            type="primary"
            size="M"
            label="Перейти к запуску"
            disabled={!canLaunchStep}
            onClick={() => goTo(STEP_LAUNCH)}
          />
        )}
      </Modal.Footer>
    )

    const isScheduledMode = effectiveLaunchMode !== 'now'
    const isScheduleBlocked = isScheduledMode && Boolean(scheduleError)
    const launchLabel = isScheduledMode
      ? (launch.isPending ? 'Планируем…' : 'Запланировать')
      : (launch.isPending ? 'Отправляем…' : 'Отправить сейчас')

    return (
      <Modal.Footer>
        <p className={styles.note}>
          {
            problems.length > 0
              ? 'Исправьте ошибки, чтобы запустить'
              : isScheduledMode
                ? 'Запланированную рассылку можно отменить до отправки'
                : 'Запущенную отправку можно остановить для ещё не отправленных писем'
          }
        </p>
        <Button type="ghost" size="M" label="Назад" onClick={() => setStep(STEP_REVIEW)}/>
        <Button
          type="primary"
          size="M"
          label={launchLabel}
          disabled={!canLaunchStep || problems.length > 0 || isScheduleBlocked || launch.isPending}
          onClick={() => launch.launch(onLaunched, scheduleRequest)}
        />
      </Modal.Footer>
    )
  }

  const isReviewScrollLocked = step === STEP_REVIEW
    && canReview
    && !isLoading
    && !isError
    && Boolean(result)
    && !isExpired
    && !preview.isPending
    && !preview.error

  return (
    <>
      <Modal
        onClose={onClose}
        variant={'drawer'}
        labelledBy="send-wizard-title"
      >
        <Modal.DrawerHeader
          eyebrow={currentCampaign.name}
          title="Настройка рассылки"
          titleId="send-wizard-title"
          onClose={onClose}
        />
        <Modal.DrawerTabs>
          <NavMenuButtons
            state={step}
            setState={goTo}
            options={[
              {name: STEP_RECIPIENTS},
              {name: STEP_REVIEW, disabled: !canReview},
              {name: STEP_LAUNCH, disabled: !canLaunchStep},
            ]}
          />
        </Modal.DrawerTabs>
        <Modal.Body className={isReviewScrollLocked ? styles.reviewBody : undefined}>
          {renderStep()}
        </Modal.Body>
        {renderFooter()}
      </Modal>

      {
        isTestOpen &&
        <CreateTestMessageModal
          projectId={currentCampaign.projectId}
          campaignId={currentCampaign.id}
          onClose={() => setIsTestOpen(false)}
        />
      }
    </>
  )
}
