import clsx from 'clsx'
import { Skeleton } from '@/shared/ui/skeleton'
import styles from './TemplateCard.module.css'

export function TemplateCardSkeleton() {
  return (
    <article className={styles.card} aria-hidden="true">
      <div className={clsx(styles.miniLetter, styles.skeletonPreview)}>
        <div className={styles.skeletonSheet}>
          <Skeleton width="64%" height={14} />
          <Skeleton width="90%" height={10} />
          <Skeleton width="76%" height={10} />
          <Skeleton width="44%" height={20} variant="pill" />
        </div>
      </div>
      <div className={styles.body}>
        <div className={styles.text} style={{ width: '100%' }}>
          <Skeleton width="72%" height={18} />
          <Skeleton width="46%" height={14} />
        </div>
        <div className={styles.footer}>
          <div className={styles.buttons}>
            <Skeleton width={108} height={32} variant="pill" />
            <Skeleton width={84} height={32} variant="pill" />
          </div>
          <Skeleton width={24} height={24} variant="rect" />
        </div>
      </div>
    </article>
  )
}
