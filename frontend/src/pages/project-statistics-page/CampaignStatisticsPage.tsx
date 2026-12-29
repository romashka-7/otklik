import { useMemo, useState } from 'react'
import { generatePath, useLocation, useNavigate, useParams } from 'react-router'
import type { EChartsCoreOption } from 'echarts/core'
import {
  campaignsApi,
  useCampaign,
  useCampaignReportRow,
  useCampaignStatistics,
} from '@/entities/campaigns'
import { getCampaignStatusColor, getCampaignStatusLabel, getSendModeLabel } from '@/entities/campaigns/lib/labels'
import {
  getDispatchStatusColor,
  getDispatchStatusLabel,
  getReminderAudienceLabel,
  useCampaignReminders,
} from '@/entities/dispatch'
import { useSenders } from '@/entities/senders'
import { NotFoundPage } from '@/pages/notfound-page'
import { ApiError } from '@/shared/api'
import { ROUTES } from '@/shared/config'
import { formatDateTime } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badges'
import { Button } from '@/shared/ui/buttons/blue-button'
import { EChart } from '@/shared/ui/echart'
import { Notification } from '@/shared/ui/notification'
import { Skeleton, SkeletonGroup, SkeletonStatCard } from '@/shared/ui/skeleton'
import { StatCard } from '@/shared/ui/stat-card'
import { TitlePageBlock } from '@/shared/ui/title-page-block'
import layout from '@/shared/ui/viewport-list/ViewportList.module.css'
import { OpeningDynamicsBlock } from '@/widgets/campaign-dispatch-panel'
import styles from './CampaignStatisticsPage.module.css'

const formatPercent = (part: number, total: number) =>
  total > 0 ? Math.round((part / total) * 100) : 0

const readThemeTokens = () => {
  const root = getComputedStyle(document.documentElement)
  const read = (name: string, fallback: string) => root.getPropertyValue(name).trim() || fallback
  return {
    primary: read('--brand-primary', '#1daff7'),
    primaryStrong: read('--brand-primary-strong', '#008acd'),
    success: read('--state-success', '#12784f'),
    error: read('--state-error', '#c9252f'),
    textPrimary: read('--text-primary', '#2a2d30'),
    textSecondary: read('--text-secondary', '#62636b'),
    borderDefault: read('--border-default', '#dcdde0'),
    surfaceSunken: read('--color-surface-sunken', '#ebebeb'),
  }
}

function CampaignStatisticsContent({ projectId, campaignId }: { projectId: number; campaignId: number }) {
  const navigate = useNavigate()
  const location = useLocation()
  const backTo = (location.state as { backTo?: string } | null)?.backTo
    ?? generatePath(ROUTES.PROJECTS.STATISTICS, { projectId: String(projectId) })

  const campaignQuery = useCampaign(campaignId)
  const reportQuery = useCampaignReportRow(projectId, campaignId)
  const statsQuery = useCampaignStatistics(campaignId)
  const remindersQuery = useCampaignReminders(campaignId)
  const sendersQuery = useSenders(projectId)

  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState<string>()
  const [showLetter, setShowLetter] = useState(false)

  const campaign = campaignQuery.data
  const reportRow = reportQuery.data
  const stats = statsQuery.data
  const reminders = remindersQuery.data ?? []
  const senders = sendersQuery.data ?? []

  const sent = stats?.sentMessages ?? reportRow?.sentMessages ?? 0
  const opened = stats?.uniqueOpenedMessages ?? reportRow?.uniqueOpenedMessages ?? 0
  const clicked = stats?.uniqueClickedMessages ?? reportRow?.uniqueClickedMessages ?? 0
  const failed = reportRow?.failedMessages ?? 0
  const cancelled = reportRow?.cancelledMessages ?? 0

  const funnelOption = useMemo<EChartsCoreOption>(() => {
    const tokens = readThemeTokens()
    return {
      textStyle: { fontFamily: 'Onest, sans-serif', color: tokens.textPrimary },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { top: 20, left: 16, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: 'category',
        data: ['Отправлено', 'Открыли', 'Перешли'],
        axisLine: { lineStyle: { color: tokens.borderDefault } },
        axisLabel: { color: tokens.textSecondary },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: tokens.textSecondary },
        splitLine: { lineStyle: { color: tokens.surfaceSunken } },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 56,
          data: [
            { value: sent, itemStyle: { color: tokens.primary } },
            { value: opened, itemStyle: { color: tokens.success } },
            { value: clicked, itemStyle: { color: tokens.primaryStrong } },
          ],
        },
      ],
    }
  }, [sent, opened, clicked])

  const breakdownOption = useMemo<EChartsCoreOption>(() => {
    const tokens = readThemeTokens()
    const openedWithoutClick = Math.max(0, opened - clicked)
    const unopened = Math.max(0, sent - opened)
    const data = [
      { value: clicked, name: 'Перешли по ссылке', itemStyle: { color: tokens.primaryStrong } },
      { value: openedWithoutClick, name: 'Открыли без перехода', itemStyle: { color: tokens.success } },
      { value: unopened, name: 'Не открыли', itemStyle: { color: tokens.primary } },
      ...(failed > 0 ? [{ value: failed, name: 'Ошибка доставки', itemStyle: { color: tokens.error } }] : []),
      ...(cancelled > 0 ? [{ value: cancelled, name: 'Отменено', itemStyle: { color: tokens.textSecondary } }] : []),
    ]

    return {
      textStyle: { fontFamily: 'Onest, sans-serif', color: tokens.textPrimary },
      tooltip: { trigger: 'item', formatter: '{b}: <b>{c}</b> ({d}%)' },
      legend: { bottom: 0, textStyle: { color: tokens.textSecondary } },
      series: [
        {
          type: 'pie',
          radius: ['48%', '74%'],
          center: ['50%', '43%'],
          avoidLabelOverlap: true,
          label: { show: false },
          data,
        },
      ],
    }
  }, [sent, opened, clicked, failed, cancelled])

  if (campaignQuery.isPending) {
    return (
      <main className={`${layout.page} ${styles.page}`}>
        <SkeletonGroup label="Загружаем статистику рассылки…" className={styles.content}>
          <Skeleton width={280} height={34} />
          <Skeleton width="100%" height={48} variant="rect" />
          <section className={styles.kpis} aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => <SkeletonStatCard key={i} />)}
          </section>
          <Skeleton width="100%" height={260} variant="rect" />
        </SkeletonGroup>
      </main>
    )
  }

  if (campaignQuery.isError) {
    return (
      <main className={`${layout.page} ${styles.page}`}>
        <TitlePageBlock
          mainTitle="Статистика рассылки"
          description=""
          handleBack={() => navigate(backTo)}
          backLabel="Вернуться к статистике"
          isError
          isEmpty
          errorMessage="Не удалось загрузить данные рассылки. Проверьте соединение и повторите попытку."
          onRetry={() => void campaignQuery.refetch()}
          buttonText=""
          handleCreateClick={() => {}}
        />
      </main>
    )
  }

  if (!campaign || campaign.projectId !== projectId) {
    return <NotFoundPage />
  }

  const sender = senders.find((s) => s.id === campaign.senderId)
  const sentDate = reportRow?.firstSentAt ?? reportRow?.reportAt
  const openRate = formatPercent(opened, sent)
  const clickRate = formatPercent(clicked, sent)
  const ctor = formatPercent(clicked, opened)
  const isError = statsQuery.isError && reportQuery.isError

  const handleExport = async () => {
    if (isExporting) return
    setExportError(undefined)
    setIsExporting(true)
    try {
      const { blob, filename } = await campaignsApi.exportProjectReport(projectId, { campaignId })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      setExportError(error instanceof ApiError ? error.message : 'Не удалось выгрузить отчёт')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <main className={`${layout.page} ${styles.page}`}>
      <TitlePageBlock
        mainTitle={campaign.name}
        description={campaign.subject?.trim() || 'Статистика рассылки'}
        handleBack={() => navigate(backTo)}
        backLabel="Вернуться к статистике"
        buttonText={isExporting ? 'Выгружаем…' : 'Выгрузить XLSX'}
        isEmpty={isError}
        handleCreateClick={() => void handleExport()}
        isError={isError}
        errorMessage="Не удалось загрузить показатели рассылки."
        onRetry={() => {
          void statsQuery.refetch()
          void reportQuery.refetch()
        }}
      />

      {exportError && <Notification type="alert" text={exportError} fullWidth />}

      {!isError && (
        <div className={styles.content}>
          <div className={styles.metaBar}>
            <Badge color={getCampaignStatusColor(campaign.status)} text={getCampaignStatusLabel(campaign.status)} />
            <Badge color="gray" text={getSendModeLabel(campaign.sendMode)} />
            {sender && (
              <span>
                Отправитель: {sender.displayName ? `${sender.displayName} <${sender.email}>` : sender.email}
              </span>
            )}
            {sentDate && <span>Дата отправки: {formatDateTime(sentDate)}</span>}
            {stats?.lastSyncedAt && <span>Синхронизировано: {formatDateTime(stats.lastSyncedAt)}</span>}
          </div>

          <section className={styles.kpis} aria-label="Ключевые показатели рассылки">
            <StatCard label="Отправлено" value={sent} hint="Принято почтовым сервером" />
            <StatCard
              label="Открыли"
              value={opened}
              hint={sent > 0 ? `Open Rate ${openRate}%` : 'Пока нет отправленных'}
            />
            <StatCard
              label="Перешли"
              value={clicked}
              hint={
                sent > 0
                  ? `Click Rate ${clickRate}%${opened > 0 ? ` · CTOR ${ctor}%` : ''}`
                  : 'Пока нет отправленных'
              }
            />
            <StatCard
              label="Ошибки"
              value={failed}
              tone={failed > 0 ? 'danger' : 'default'}
              hint={failed > 0 ? 'Не удалось доставить' : 'Ошибок не было'}
            />
            <StatCard
              label="Отменено"
              value={cancelled}
              tone={cancelled > 0 ? 'danger' : 'default'}
              hint={cancelled > 0 ? 'Остановлено до отправки' : 'Отмен не было'}
            />
          </section>

          <OpeningDynamicsBlock campaignId={campaignId} showChart className={styles.chartCard} />

          <div className={styles.chartsRow}>
            <section className={styles.chartCard} aria-label="Воронка отклика">
              <div className={styles.chartHeader}>
                <h3>Воронка отклика</h3>
                <p>Соотношение отправленных писем, открытий и переходов</p>
              </div>
              <EChart option={funnelOption} height={280} ariaLabel="Воронка отклика рассылки" />
            </section>

            <section className={styles.chartCard} aria-label="Структура исходов">
              <div className={styles.chartHeader}>
                <h3>Структура исходов</h3>
                <p>Распределение получателей по результату отправки и чтения</p>
              </div>
              <EChart option={breakdownOption} height={280} ariaLabel="Структура исходов рассылки" />
            </section>
          </div>

          <Notification
            type="info"
            text="Открытие считается по загрузке картинки-пикселя: её могут загрузить почтовые программы автоматически, поэтому это не доказательство прочтения. Переход по ссылке тоже засчитывается как открытие"
            fullWidth
          />

          {reminders.length > 0 && (
            <section className={styles.sectionCard} aria-label="Серия напоминаний">
              <div className={styles.sectionTop}>
                <h3 className={styles.sectionTitle}>Серия напоминаний ({reminders.length})</h3>
              </div>
              <div className={styles.table}>
                <div className={`${styles.reminderGrid} ${styles.tableHeader}`}>
                  <p>Напоминание</p>
                  <p>Статус</p>
                  <p>Аудитория</p>
                  <p>Запланировано</p>
                </div>
                {reminders.map((reminder) => (
                  <div
                    key={reminder.campaignId}
                    className={`${styles.reminderGrid} ${styles.tableRow}`}
                    onClick={() => navigate(
                      generatePath(ROUTES.PROJECTS.CAMPAIGN_STATISTICS, {
                        projectId: String(projectId),
                        campaignId: String(reminder.campaignId),
                      }),
                      { state: { backTo } },
                    )}
                  >
                    <p className={styles.name} title={reminder.name}>{reminder.name}</p>
                    <div>
                      <Badge color={getDispatchStatusColor(reminder.status)} text={getDispatchStatusLabel(reminder.status)} />
                    </div>
                    <p className={styles.muted}>{getReminderAudienceLabel(reminder.audience)}</p>
                    <p className={styles.muted}>{formatDateTime(reminder.scheduledAt)}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {campaign.htmlBody?.trim() && (
            <section className={styles.sectionCard} aria-label="Содержимое письма">
              <div className={styles.sectionTop}>
                <h3 className={styles.sectionTitle}>Содержимое письма</h3>
                <Button
                  type="secondary"
                  size="S"
                  label={showLetter ? 'Скрыть письмо' : 'Показать письмо'}
                  onClick={() => setShowLetter((prev) => !prev)}
                />
              </div>
              {showLetter && (
                <iframe
                  className={styles.letterFrame}
                  title="Предпросмотр отправленного письма"
                  sandbox=""
                  referrerPolicy="no-referrer"
                  srcDoc={campaign.htmlBody}
                />
              )}
            </section>
          )}
        </div>
      )}
    </main>
  )
}

export function CampaignStatisticsPage() {
  const params = useParams()
  const projectId = Number(params.projectId)
  const campaignId = Number(params.campaignId)
  if (![projectId, campaignId].every((id) => Number.isSafeInteger(id) && id > 0)) {
    return <NotFoundPage />
  }
  return <CampaignStatisticsContent key={`${projectId}:${campaignId}`} projectId={projectId} campaignId={campaignId} />
}
