import {useMemo} from 'react'
import clsx from 'clsx'
import type {EChartsCoreOption} from 'echarts/core'
import {useCampaignOpeningDynamics} from '@/entities/campaigns'
import {ApiError} from '@/shared/api'
import {formatDateTime} from '@/shared/lib/format'
import {Badge} from '@/shared/ui/badges'
import {Button} from '@/shared/ui/buttons/blue-button'
import {EChart} from '@/shared/ui/echart'
import {Skeleton, SkeletonGroup, SkeletonStatCard} from '@/shared/ui/skeleton'
import styles from './OpeningDynamicsBlock.module.css'

interface OpeningDynamicsBlockProps {
  campaignId: number
  showChart?: boolean
  className?: string
}

const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0)

const readChartTokens = () => {
  const root = getComputedStyle(document.documentElement)
  const read = (name: string, fallback: string) => root.getPropertyValue(name).trim() || fallback
  return {
    primary: read('--brand-primary', '#1daff7'),
    textPrimary: read('--text-primary', '#2a2d30'),
    textSecondary: read('--text-secondary', '#62636b'),
    borderDefault: read('--border-default', '#dcdde0'),
    surfaceSunken: read('--color-surface-sunken', '#ebebeb'),
  }
}

export const OpeningDynamicsBlock = ({campaignId, showChart = false, className}: OpeningDynamicsBlockProps) => {
  const {data, isLoading, error, refetch} = useCampaignOpeningDynamics(campaignId)

  const chartOption = useMemo<EChartsCoreOption>(() => {
    const points = data?.points ?? []
    const sent = data?.sentMessages ?? 0
    const tokens = readChartTokens()

    return {
      textStyle: {fontFamily: 'Onest, sans-serif', color: tokens.textPrimary},
      tooltip: {
        trigger: 'axis',
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params as {dataIndex: number; value: number}[] : []
          const entry = list[0]
          if (!entry) return ''
          const point = points[entry.dataIndex]
          if (!point) return ''
          const share = sent > 0 ? ` (${pct(point.uniqueOpenedMessages, sent)}% от отправленных)` : ''
          const status = point.isComplete ? '' : '<br/>Идёт сбор данных'
          return `<b>За ${point.minutes} минут</b><br/>Открыли: <b>${point.uniqueOpenedMessages}</b>${share}${status}`
        },
      },
      grid: {top: 20, left: 16, right: 20, bottom: 28, containLabel: true},
      xAxis: {
        type: 'category',
        boundaryGap: true,
        data: points.map((p) => `${p.minutes} мин`),
        axisLine: {lineStyle: {color: tokens.borderDefault}},
        axisLabel: {color: tokens.textSecondary},
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: {color: tokens.textSecondary},
        splitLine: {lineStyle: {color: tokens.surfaceSunken}},
      },
      series: [
        {
          name: 'Уникальные открытия',
          type: 'bar',
          barMaxWidth: 48,
          data: points.map((p) => p.uniqueOpenedMessages),
          itemStyle: {color: tokens.primary},
        },
        {
          name: 'Накопительный тренд',
          type: 'line',
          smooth: true,
          data: points.map((p) => p.uniqueOpenedMessages),
          itemStyle: {color: tokens.primary},
        },
      ],
    }
  }, [data])

  if (error instanceof ApiError && (error.status === 401 || error.status === 404 || error.status === 501)) {
    return null
  }

  if (isLoading) {
    return (
      <SkeletonGroup label="Загружаем скорость открытий…" className={clsx(styles.block, className)}>
        <Skeleton width={180} height={18} />
        {showChart && <Skeleton variant="rect" width="100%" height={220} />}
        <div className={styles.cards} aria-hidden="true">
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
        </div>
      </SkeletonGroup>
    )
  }

  if (error || !data) {
    return (
      <div className={clsx(styles.error, className)}>
        <p>Не удалось загрузить скорость открытий</p>
        <Button type="secondary" size="S" label="Повторить" onClick={() => refetch()} />
      </div>
    )
  }

  if (!data.startedAt || data.points.length === 0) {
    return (
      <section className={clsx(styles.block, className)} aria-label="Скорость открытий">
        <div className={styles.header}>
          <h4 className={styles.title}>Скорость открытий</h4>
        </div>
        <div className={styles.empty}>
          <p>Показатели за 15, 30 и 60 минут появятся после приёма первых писем почтовым сервером.</p>
        </div>
      </section>
    )
  }

  return (
    <section className={clsx(styles.block, className)} aria-label="Скорость открытий">
      <div className={styles.header}>
        <h4 className={styles.title}>Скорость открытий</h4>
        <p className={styles.meta}>Отсчёт от первого приёма письма: {formatDateTime(data.startedAt)}</p>
      </div>

      {showChart && (
        <EChart
          option={chartOption}
          height={230}
          ariaLabel="Скорость открытий за 15, 30 и 60 минут"
        />
      )}

      <div className={styles.cards}>
        {data.points.map((point) => {
          const sentShare = pct(point.uniqueOpenedMessages, data.sentMessages)
          const openedShare = pct(point.uniqueOpenedMessages, data.uniqueOpenedMessages)
          return (
            <div key={point.minutes} className={styles.card}>
              <div className={styles.cardTop}>
                <span className={styles.cardLabel}>За {point.minutes} мин</span>
                {!point.isComplete && <Badge color="blue" text="Идёт сбор" />}
              </div>
              <p className={styles.cardValue}>{point.uniqueOpenedMessages}</p>
              <div className={styles.barTrack} aria-hidden="true">
                <div className={styles.barFill} style={{width: `${Math.min(100, sentShare)}%`}} />
              </div>
              <p className={styles.cardHint}>
                {data.sentMessages > 0 ? `${sentShare}% от отправленных` : 'Нет отправленных'}
                {data.uniqueOpenedMessages > 0 ? ` · ${openedShare}% от открытий` : ''}
              </p>
            </div>
          )
        })}
      </div>

      <p className={styles.meta}>
        Показатели накопительные: 30 мин включают первые 15 мин. Переход по ссылке засчитывается как открытие.
      </p>
    </section>
  )
}
