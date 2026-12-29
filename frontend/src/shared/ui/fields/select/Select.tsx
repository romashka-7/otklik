import type { ComponentPropsWithoutRef } from 'react'
import clsx from 'clsx'
import { ChevronRightIcon } from '@/shared/assets/icons'
import fieldStyles from '../field-control.module.css'
import styles from './Select.module.css'

interface SelectProps extends Omit<ComponentPropsWithoutRef<'select'>, 'children' | 'multiple'> {
  options: ReadonlyArray<{ value: string; label: string }>
}

export function Select({ options, className, title, ...props }: SelectProps) {
  const selectedLabel = options.find((option) => option.value === String(props.value ?? ''))?.label
  return (
    <div className={styles.container}>
      <select
        {...props}
        title={title ?? selectedLabel}
        className={clsx(fieldStyles.control, styles.select, className)}
      >
        {options.map(({ value, label }) => <option className={styles.option} key={value} value={value}>{label}</option>)}
      </select>
      <ChevronRightIcon aria-hidden="true" className={styles.chevron} />
    </div>
  )
}
