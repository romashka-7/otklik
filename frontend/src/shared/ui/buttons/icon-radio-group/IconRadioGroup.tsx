import styles from './IconRadioGroup.module.css'
import type { ReactNode } from 'react'
import { IconToggleButton } from '@/shared/ui/buttons/icon-toggle-button'

export interface IconRadioOption<T extends string> {
  value: T
  label: string
  icon: ReactNode
}

interface IconRadioGroupProps<T extends string> {
  /** Accessible name of the whole group. */
  label: string
  options: ReadonlyArray<IconRadioOption<T>>
  value: T | undefined
  onChange: (value: T) => void
}

/** Dependent toggles: exactly one option is selected. */
export const IconRadioGroup = <T extends string>({ label, options, value, onChange }: IconRadioGroupProps<T>) => {
  return (
    <div className={styles.group} role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <IconToggleButton
          key={option.value}
          role="radio"
          icon={option.icon}
          label={option.label}
          active={option.value === value}
          aria-checked={option.value === value}
          onClick={() => onChange(option.value)}
        />
      ))}
    </div>
  )
}
