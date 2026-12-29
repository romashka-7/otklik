import clsx from 'clsx'
import { Skeleton } from '@/shared/ui/skeleton'
import styles from './ProjectCard.module.css'

export function ProjectCardSkeleton() {
  return (
    <div className={clsx(styles.card, styles.skeletonCard)} aria-hidden="true">
      <div className={styles.headerRow}>
        <div className={styles.textContainer}>
          <Skeleton width="68%" height={22} />
          <Skeleton width="92%" height={14} />
          <Skeleton width="64%" height={14} />
        </div>
        <Skeleton width={20} height={20} variant="rect" />
      </div>
      <Skeleton width={32} height={32} variant="circle" className={styles.skeletonAction} />
    </div>
  )
}
