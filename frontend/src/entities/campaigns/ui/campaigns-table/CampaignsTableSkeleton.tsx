import clsx from 'clsx'
import { Skeleton, SkeletonGroup } from '@/shared/ui/skeleton'
import styles from './CampaignsTable.module.css'

interface CampaignsTableSkeletonProps {
  rows?: number
  label?: string
}

const NAME_WIDTHS = ['66%', '55%', '78%', '60%', '72%', '58%']
const SUBJECT_WIDTHS = ['58%', '72%', '48%', '64%', '52%', '68%']

export function CampaignsTableSkeleton({
  rows = 6,
  label = 'Загрузка рассылок…',
}: CampaignsTableSkeletonProps) {
  return (
    <SkeletonGroup label={label} className={styles.main}>
      <div className={clsx(styles.grid, styles.header)} aria-hidden="true">
        <p>Название</p>
        <p>Тема письма</p>
        <p>Режим</p>
        <p>Статус</p>
        <p>Обновлено</p>
      </div>
      <div className={styles.campaignsList} aria-hidden="true">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className={clsx(styles.grid, styles.campaignRow)}>
            <Skeleton width={NAME_WIDTHS[index % NAME_WIDTHS.length]} height={16} />
            <Skeleton width={SUBJECT_WIDTHS[index % SUBJECT_WIDTHS.length]} height={14} />
            <div className={styles.mode}>
              <Skeleton width={84} height={24} variant="pill" />
            </div>
            <div className={styles.status}>
              <Skeleton width={88} height={24} variant="pill" />
            </div>
            <Skeleton width={72} height={14} />
            <Skeleton width={20} height={20} variant="rect" className={styles.menu} />
          </div>
        ))}
      </div>
    </SkeletonGroup>
  )
}
