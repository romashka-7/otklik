import { useMemo, useState, type ReactNode } from 'react'
import { generatePath, Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import type { EChartsCoreOption } from 'echarts/core'
import {
  campaignsApi,
  useProjectCampaignReport,
  type CampaignReportItem,
  type CampaignReportParams,
} from '@/entities/campaigns'
import { getCampaignStatusColor, getCampaignStatusLabel } from '@/entities/campaigns/lib/labels'
import { useProject, useProjectOptions } from '@/entities/projects'
import { NotFoundPage } from '@/pages/notfound-page'
import { ApiError } from '@/shared/api'
import { ChartIcon } from '@/shared/assets/icons'
import { ROUTES } from '@/shared/config'
import { formatDate, formatDateTime, parseValidDate, plural } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badges'
import { EChart } from '@/shared/ui/echart'
import { EmptyState } from '@/shared/ui/empty-state'
import { Select } from '@/shared/ui/fields/select'
import { Notification } from '@/shared/ui/notification'
import { Pagination } from '@/shared/ui/pagination'
import { Skeleton, SkeletonGroup, SkeletonStatCard } from '@/shared/ui/skeleton'
import { StatCard } from '@/shared/ui/stat-card'
import { Switch } from '@/shared/ui/switch'
import { TitlePageBlock } from '@/shared/ui/title-page-block'
import layout from '@/shared/ui/viewport-list/ViewportList.module.css'
import { ProjectNavigation } from '@/widgets/project-navigation'
import styles from './ProjectStatisticsPage.module.css'

type PeriodPreset = 'За всё время' | '30 дней' | '7 дней' | 'Свой период'

const PERIOD_OPTIONS: PeriodPreset[] = ['За всё время', '30 дней', '7 дней', 'Свой период']
const TABLE_PAGE_SIZE = 10

const STATS_ROW_WIDTHS = ['54%', '70%', '46%', '62%']

function StatisticsContentSkeleton({ label = 'Загружаем статистику…' }: { label?: string }) {
  return (
    <SkeletonGroup label={label} className={styles.content}>
      <section className={styles.kpis} aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <SkeletonStatCard key={index} />
        ))}
      </section>

      <section className={styles.chartCard} aria-hidden="true">
        <div className={styles.chartHeader}>
          <Skeleton width={240} height={18} />
          <Skeleton width={280} height={14} />
        </div>
        <Skeleton variant="rect" width="100%" height={300} />
      </section>

      <div className={styles.chartsRow} aria-hidden="true">
        {Array.from({ length: 2 }, (_, index) => (
          <section key={index} className={styles.chartCard}>
            <div className={styles.chartHeader}>
              <Skeleton width={190} height={18} />
              <Skeleton width={250} height={14} />
            </div>
            <Skeleton variant="rect" width="100%" height={300} />
          </section>
        ))}
      </div>

      <section className={styles.tableSection} aria-hidden="true">
        <div className={styles.table}>
          <div className={`${styles.tableGrid} ${styles.tableHeader}`}>
            <p>Рассылка</p>
            <p>Статус</p>
            <p>Дата отправки</p>
            <p>Отправлено</p>
            <p>Открыли</p>
            <p>Перешли</p>
            <p>Отменено</p>
          </div>
          {STATS_ROW_WIDTHS.map((width, index) => (
            <div key={index} className={`${styles.tableGrid} ${styles.tableRow}`}>
              <Skeleton width={width} height={16} />
              <Skeleton width={88} height={24} variant="pill" />
              <Skeleton width={104} height={14} />
              <Skeleton width={42} height={14} />
              <Skeleton width={64} height={14} />
              <Skeleton width={64} height={14} />
              <Skeleton width={36} height={14} />
            </div>
          ))}
        </div>
      </section>
    </SkeletonGroup>
  )
}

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

const toDateInputValue = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const parseLocalDate = (value: string) => {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 0, 0, 0, 0)
}

const buildDateRange = (days: number): CampaignReportParams => {
  const now = new Date()
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0)
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1), 0, 0, 0, 0)
  return { from: from.toISOString(), to: to.toISOString() }
}

const formatPercent = (part: number, total: number) =>
  total > 0 ? Math.round((part / total) * 100) : 0

const shortName = (value: string, max = 22) =>
  value.length > max ? `${value.slice(0, max - 1)}…` : value

const getItemDate = (item: CampaignReportItem) => item.firstSentAt ?? item.reportAt ?? ''

function ProjectStatistics({ projectId, projectPicker }: {
  projectId: number
  projectPicker?: ReactNode
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const backTo = `${location.pathname}${location.search}`
  const { data: project } = useProject(projectPicker ? undefined : projectId)

  const [preset, setPreset] = useState<PeriodPreset>('За всё время')
  const [customFrom, setCustomFrom] = useState(() => {
    const date = new Date()
    date.setDate(date.getDate() - 29)
    return toDateInputValue(date)
  })
  const [customTo, setCustomTo] = useState(() => toDateInputValue(new Date()))
  const [tablePage, setTablePage] = useState(0)
  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState<string>()

  const customError = useMemo(() => {
    if (preset !== 'Свой период') return undefined
    if (!customFrom || !customTo) return 'Укажите обе даты периода'
    if (customFrom > customTo) return 'Дата начала не может быть позже даты окончания'
    return undefined
  }, [preset, customFrom, customTo])

  const reportParams = useMemo<CampaignReportParams | undefined>(() => {
    if (preset === 'За всё время') return undefined
    if (preset === '7 дней') return buildDateRange(7)
    if (preset === '30 дней') return buildDateRange(30)
    if (customError) return undefined
    const from = parseLocalDate(customFrom)
    const to = parseLocalDate(customTo)
    to.setDate(to.getDate() + 1)
    return { from: from.toISOString(), to: to.toISOString() }
  }, [preset, customFrom, customTo, customError])

  const isQueryEnabled = preset !== 'Свой период' || !customError
  const { data: items = [], isPending, isError, refetch } = useProjectCampaignReport(
    projectId,
    reportParams,
    isQueryEnabled,
  )

  const handlePresetChange = (value: string) => {
    setPreset(value as PeriodPreset)
    setTablePage(0)
    setExportError(undefined)
  }

  const handleExport = async () => {
    if (isExporting || !isQueryEnabled) return
    setExportError(undefined)
    setIsExporting(true)
    try {
      const { blob, filename } = await campaignsApi.exportProjectReport(projectId, reportParams)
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

  const totals = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        acc.sent += item.sentMessages
        acc.opened += item.uniqueOpenedMessages
        acc.clicked += item.uniqueClickedMessages
        acc.cancelled += item.cancelledMessages
        return acc
      },
      { sent: 0, opened: 0, clicked: 0, cancelled: 0 },
    )
  }, [items])

  const openRate = formatPercent(totals.opened, totals.sent)
  const clickRate = formatPercent(totals.clicked, totals.sent)

  const timelineOption = useMemo<EChartsCoreOption>(() => {
    const tokens = readThemeTokens()
    const byDay = new Map<string, { label: string; sent: number; opened: number; clicked: number }>()
    const dated = items
      .map((item) => {
        const rawDate = getItemDate(item)
        const parsed = parseValidDate(rawDate)
        return parsed ? { item, rawDate, parsed } : null
      })
      .filter((entry): entry is { item: CampaignReportItem; rawDate: string; parsed: Date } => entry !== null)
      .sort((a, b) => a.parsed.getTime() - b.parsed.getTime())

    for (const { item, rawDate, parsed } of dated) {
      const dayKey = toDateInputValue(parsed)
      const existing = byDay.get(dayKey) ?? {
        label: formatDate(rawDate),
        sent: 0,
        opened: 0,
        clicked: 0,
      }
      existing.sent += item.sentMessages
      existing.opened += item.uniqueOpenedMessages
      existing.clicked += item.uniqueClickedMessages
      byDay.set(dayKey, existing)
    }

    const rows = Array.from(byDay.values())
    return {
      textStyle: { fontFamily: 'Onest, sans-serif', color: tokens.textPrimary },
      tooltip: { trigger: 'axis' },
      legend: { bottom: 0, textStyle: { color: tokens.textSecondary } },
      grid: { top: 20, left: 16, right: 20, bottom: 44, containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: rows.map((row) => row.label),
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
          name: 'Отправлено',
          type: 'line',
          smooth: true,
          data: rows.map((row) => row.sent),
          itemStyle: { color: tokens.primary },
          areaStyle: { color: tokens.primary, opacity: 0.12 },
        },
        {
          name: 'Открыли',
          type: 'line',
          smooth: true,
          data: rows.map((row) => row.opened),
          itemStyle: { color: tokens.success },
          areaStyle: { color: tokens.success, opacity: 0.12 },
        },
        {
          name: 'Перешли',
          type: 'line',
          smooth: true,
          data: rows.map((row) => row.clicked),
          itemStyle: { color: tokens.primaryStrong },
        },
      ],
    }
  }, [items])

  const comparisonOption = useMemo<EChartsCoreOption>(() => {
    const tokens = readThemeTokens()
    const recent = [...items]
      .sort((a, b) => (parseValidDate(getItemDate(b))?.getTime() ?? 0) - (parseValidDate(getItemDate(a))?.getTime() ?? 0))
      .slice(0, 10)
      .reverse()

    return {
      textStyle: { fontFamily: 'Onest, sans-serif', color: tokens.textPrimary },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params as { dataIndex: number; marker: string; seriesName: string; value: number }[] : []
          if (list.length === 0) return ''
          const item = recent[list[0].dataIndex]
          const lines = list.map((entry) => `${entry.marker} ${entry.seriesName}: <b>${entry.value}</b>`)
          return [`<b>${item?.name ?? ''}</b>`, ...lines].join('<br/>')
        },
      },
      legend: { bottom: 0, textStyle: { color: tokens.textSecondary } },
      grid: { top: 20, left: 16, right: 16, bottom: 52, containLabel: true },
      xAxis: {
        type: 'category',
        data: recent.map((item) => shortName(item.name)),
        axisLine: { lineStyle: { color: tokens.borderDefault } },
        axisLabel: { color: tokens.textSecondary, interval: 0, rotate: recent.length > 5 ? 20 : 0 },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: tokens.textSecondary },
        splitLine: { lineStyle: { color: tokens.surfaceSunken } },
      },
      series: [
        { name: 'Отправлено', type: 'bar', data: recent.map((item) => item.sentMessages), itemStyle: { color: tokens.primary } },
        { name: 'Открыли', type: 'bar', data: recent.map((item) => item.uniqueOpenedMessages), itemStyle: { color: tokens.success } },
        { name: 'Перешли', type: 'bar', data: recent.map((item) => item.uniqueClickedMessages), itemStyle: { color: tokens.primaryStrong } },
      ],
    }
  }, [items])

  const breakdownOption = useMemo<EChartsCoreOption>(() => {
    const tokens = readThemeTokens()
    const openedWithoutClick = Math.max(0, totals.opened - totals.clicked)
    const unopened = Math.max(0, totals.sent - totals.opened)
    const data = [
      { value: totals.clicked, name: 'Перешли по ссылке', itemStyle: { color: tokens.primaryStrong } },
      { value: openedWithoutClick, name: 'Открыли без перехода', itemStyle: { color: tokens.success } },
      { value: unopened, name: 'Не открыли', itemStyle: { color: tokens.primary } },
      ...(totals.cancelled > 0
        ? [{ value: totals.cancelled, name: 'Отменено', itemStyle: { color: tokens.error } }]
        : []),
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
  }, [totals])

  const totalPages = Math.max(1, Math.ceil(items.length / TABLE_PAGE_SIZE))
  const safePage = Math.min(tablePage, totalPages - 1)
  const visibleRows = items.slice(safePage * TABLE_PAGE_SIZE, (safePage + 1) * TABLE_PAGE_SIZE)

  return (
    <main className={`${layout.page} ${styles.page}`}>
      <TitlePageBlock
        mainTitle={projectPicker ? 'Статистика' : project?.name ?? 'Проект'}
        description={projectPicker ? 'Сводные показатели и отчёты по рассылкам проекта' : project?.description ?? ''}
        handleBack={projectPicker ? undefined : () => navigate(ROUTES.PROJECTS.BASE)}
        backLabel="Вернуться к проектам"
        buttonText={isExporting ? 'Выгружаем…' : 'Выгрузить XLSX'}
        isEmpty={isError || items.length === 0 || !isQueryEnabled}
        handleCreateClick={() => void handleExport()}
        isError={isError}
        errorMessage="Не удалось загрузить статистику проекта. Проверьте соединение и повторите попытку."
        onRetry={() => void refetch()}
      />

      <div className={styles.controlsBar}>
        {projectPicker ?? <ProjectNavigation projectId={projectId} />}

        <section className={styles.filters} aria-label="Фильтр периода">
          <Switch options={PERIOD_OPTIONS} state={preset} setState={handlePresetChange} />
          {
            preset === 'Свой период' &&
            <div className={styles.customDates}>
              <label className={styles.dateField}>
                <span>С</span>
                <input
                  type="date"
                  className={styles.dateInput}
                  value={customFrom}
                  max={customTo || undefined}
                  onChange={(e) => {
                    setCustomFrom(e.target.value)
                    setTablePage(0)
                  }}
                />
              </label>
              <label className={styles.dateField}>
                <span>По</span>
                <input
                  type="date"
                  className={styles.dateInput}
                  value={customTo}
                  min={customFrom || undefined}
                  onChange={(e) => {
                    setCustomTo(e.target.value)
                    setTablePage(0)
                  }}
                />
              </label>
            </div>
          }
        </section>
      </div>

      {customError && <Notification type="alert" text={customError} fullWidth />}
      {exportError && <Notification type="alert" text={exportError} fullWidth />}

      {isQueryEnabled && isPending && <StatisticsContentSkeleton />}

      {isQueryEnabled && !isPending && !isError && items.length === 0 && (
        <div className={layout.empty}>
          <EmptyState
            icon={ChartIcon}
            title="Статистики пока нет"
            description={
              preset === 'За всё время'
                ? 'Запустите хотя бы одну рассылку, чтобы здесь появились показатели и графики.'
                : 'За выбранный период нет отправленных или отменённых рассылок.'
            }
          />
        </div>
      )}

      {isQueryEnabled && !isError && items.length > 0 && (
        <div className={styles.content}>
          <section className={styles.kpis} aria-label="Ключевые показатели">
            <StatCard
              label="Отправлено"
              value={totals.sent}
              hint={`${items.length} ${plural(items.length, ['рассылка', 'рассылки', 'рассылок'])}`}
            />
            <StatCard
              label="Открыли"
              value={totals.opened}
              hint={totals.sent > 0 ? `Open Rate ${openRate}%` : 'Пока нет отправленных'}
            />
            <StatCard
              label="Перешли"
              value={totals.clicked}
              hint={totals.sent > 0 ? `Click Rate ${clickRate}%` : 'Пока нет отправленных'}
            />
            <StatCard
              label="Отменено"
              value={totals.cancelled}
              tone={totals.cancelled > 0 ? 'danger' : 'default'}
              hint={totals.cancelled > 0 ? 'Остановлено до отправки' : 'Отмен не было'}
            />
          </section>

          <section className={styles.chartCard} aria-label="Динамика отправок и откликов">
            <div className={styles.chartHeader}>
              <h3>Динамика отправок и откликов</h3>
              <p>По дате первой отправки каждой рассылки</p>
            </div>
            <EChart option={timelineOption} height={300} ariaLabel="График динамики отправок, открытий и переходов" />
          </section>

          <div className={styles.chartsRow}>
            <section className={styles.chartCard} aria-label="Сравнение рассылок">
              <div className={styles.chartHeader}>
                <h3>Сравнение рассылок</h3>
                <p>До 10 последних рассылок за выбранный период</p>
              </div>
              <EChart option={comparisonOption} height={300} ariaLabel="Сравнение отправок, открытий и переходов по рассылкам" />
            </section>

            <section className={styles.chartCard} aria-label="Структура отклика">
              <div className={styles.chartHeader}>
                <h3>Структура отклика</h3>
                <p>Соотношение переходов, открытий и отказов</p>
              </div>
              <EChart option={breakdownOption} height={300} ariaLabel="Структура отклика получателей" />
            </section>
          </div>

          <Notification
            type="info"
            text="Открытие считается по загрузке картинки-пикселя: её могут загрузить почтовые программы автоматически, поэтому это не доказательство прочтения. Переход по ссылке тоже засчитывается как открытие"
            fullWidth
          />

          <section className={styles.tableSection} aria-label="Сводка по рассылкам">
            <div className={styles.table}>
              <div className={`${styles.tableGrid} ${styles.tableHeader}`}>
                <p>Рассылка</p>
                <p>Статус</p>
                <p>Дата отправки</p>
                <p>Отправлено</p>
                <p>Открыли</p>
                <p>Перешли</p>
                <p>Отменено</p>
              </div>
              <div>
                {visibleRows.map((item: CampaignReportItem) => {
                  const detailPath = generatePath(ROUTES.PROJECTS.CAMPAIGN_STATISTICS, {
                    projectId: String(projectId),
                    campaignId: String(item.campaignId),
                  })
                  const rowDate = getItemDate(item)
                  return (
                    <div
                      key={item.campaignId}
                      className={`${styles.tableGrid} ${styles.tableRow} ${styles.clickableRow}`}
                      onClick={() => navigate(detailPath, { state: { backTo } })}
                    >
                      <Link
                        className={styles.nameLink}
                        to={detailPath}
                        state={{ backTo }}
                        title={item.name}
                        onClick={(event) => event.stopPropagation()}
                      >
                        {item.name}
                      </Link>
                      <div>
                        <Badge color={getCampaignStatusColor(item.status)} text={getCampaignStatusLabel(item.status)} />
                      </div>
                      <p className={styles.muted}>{parseValidDate(rowDate) ? formatDateTime(rowDate) : '—'}</p>
                      <p className={styles.number}>{item.sentMessages}</p>
                      <p className={styles.number}>
                        {item.uniqueOpenedMessages} ({formatPercent(item.uniqueOpenedMessages, item.sentMessages)}%)
                      </p>
                      <p className={styles.number}>
                        {item.uniqueClickedMessages} ({formatPercent(item.uniqueClickedMessages, item.sentMessages)}%)
                      </p>
                      <p className={styles.number}>{item.cancelledMessages}</p>
                    </div>
                  )
                })}
              </div>
            </div>

            {items.length > TABLE_PAGE_SIZE && (
              <Pagination
                page={safePage}
                size={TABLE_PAGE_SIZE}
                total={items.length}
                onChange={setTablePage}
              />
            )}
          </section>
        </div>
      )}
    </main>
  )
}

function GlobalStatistics() {
  const [search, setSearch] = useSearchParams()
  const { data: projects = [], isPending, error, refetch } = useProjectOptions()

  if (isPending) {
    return (
      <main className={`${layout.page} ${styles.page}`}>
        <div className={styles.headerSkeleton} aria-hidden="true">
          <div className={styles.headerSkeletonText}>
            <Skeleton width={180} height={36} />
            <Skeleton width={320} height={18} />
          </div>
        </div>
        <div className={styles.controlsBar} aria-hidden="true">
          <Skeleton width={280} height={36} variant="rect" />
          <Skeleton width={360} height={36} variant="pill" />
        </div>
        <StatisticsContentSkeleton label="Загрузка проектов…" />
      </main>
    )
  }
  if (error || projects.length === 0) {
    return (
      <main className={`${layout.page} ${styles.page}`}>
        <TitlePageBlock
          mainTitle="Статистика"
          description="Сводные показатели и отчёты по рассылкам проекта"
          isError={Boolean(error)}
          isEmpty
          errorMessage={error?.message ?? ''}
          buttonText=""
          handleCreateClick={() => void refetch()}
        />
        {!error && (
          <div className={layout.empty}>
            <EmptyState
              icon={ChartIcon}
              title="Проектов пока нет"
              description="Создайте проект, чтобы смотреть статистику рассылок."
            />
          </div>
        )}
      </main>
    )
  }

  const project = projects.find(({ id }) => String(id) === search.get('project')) ?? projects[0]
  return (
    <ProjectStatistics
      key={project.id}
      projectId={project.id}
      projectPicker={
        <label className={styles.projectPicker}>
          Проект
          <Select
            value={String(project.id)}
            options={projects.map(({ id, name }) => ({ value: String(id), label: name }))}
            onChange={(event) => {
              const next = new URLSearchParams(search)
              next.set('project', event.target.value)
              setSearch(next)
            }}
          />
        </label>
      }
    />
  )
}

export function ProjectStatisticsPage() {
  const { projectId: routeProject } = useParams()
  if (routeProject === undefined) return <GlobalStatistics />
  const projectId = Number(routeProject)
  if (!Number.isSafeInteger(projectId) || projectId <= 0) return <NotFoundPage />
  return <ProjectStatistics key={projectId} projectId={projectId} />
}
