import styles from './StatCard.module.css'
import clsx from "clsx";

interface StatCardProps {
  label: string
  value: number | string
  hint?: string
  tone?: 'default' | 'danger'
}

export const StatCard = ({label, value, hint, tone = 'default'}: StatCardProps) => {
  return (
    <div className={styles.card}>
      <p className={styles.label}>{label}</p>
      <p className={clsx(styles.value, tone === 'danger' && styles.danger)}>{value}</p>
      {hint && <p className={styles.hint}>{hint}</p>}
    </div>
  )
}
