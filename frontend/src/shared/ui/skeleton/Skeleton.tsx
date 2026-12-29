import type { ReactNode } from 'react'
import clsx from 'clsx'
import styles from './Skeleton.module.css'

type SkeletonVariant = 'text' | 'rect' | 'pill' | 'circle'

interface SkeletonProps {
  width?: number | string
  height?: number | string
  variant?: SkeletonVariant
  className?: string
}

export function Skeleton({ width, height, variant = 'text', className }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={clsx(styles.skeleton, styles[variant], className)}
      style={{ width, height }}
    />
  )
}

interface SkeletonGroupProps {
  label: string
  className?: string
  children: ReactNode
}

export function SkeletonGroup({ label, className, children }: SkeletonGroupProps) {
  return (
    <div className={className} role="status" aria-busy="true">
      <span className={styles.srOnly}>{label}</span>
      {children}
    </div>
  )
}

export function SkeletonStatCard({ className }: { className?: string }) {
  return (
    <div className={clsx(styles.statCard, className)} aria-hidden="true">
      <Skeleton width="52%" height={14} />
      <Skeleton width="38%" height={36} variant="rect" />
      <Skeleton width="68%" height={12} />
    </div>
  )
}

export interface SkeletonRowConfig {
  primaryWidth: string
  secondaryWidth?: string
  trailingWidth?: string
  indent?: number
  leadingBox?: boolean
}

interface SkeletonRowsProps {
  rows: readonly SkeletonRowConfig[]
  bordered?: boolean
  compact?: boolean
  className?: string
}

export function SkeletonRows({ rows, bordered = false, compact = false, className }: SkeletonRowsProps) {
  return (
    <div
      className={clsx(styles.rows, bordered && styles.rowsBordered, className)}
      aria-hidden="true"
    >
      {rows.map((row, index) => (
        <div
          key={index}
          className={clsx(styles.row, compact && styles.rowCompact)}
          style={row.indent !== undefined ? { paddingLeft: (bordered ? 16 : 0) + row.indent * 28 } : undefined}
        >
          {row.leadingBox && <Skeleton width={18} height={18} variant="rect" />}
          <div className={styles.rowContent}>
            <Skeleton width={row.primaryWidth} height={14} />
            {row.secondaryWidth && <Skeleton width={row.secondaryWidth} height={12} />}
          </div>
          {row.trailingWidth && <Skeleton width={row.trailingWidth} height={14} />}
        </div>
      ))}
    </div>
  )
}
