import styles from './IconToggleButton.module.css'
import clsx from 'clsx'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'

interface IconToggleButtonProps extends Omit<ComponentPropsWithoutRef<'button'>, 'type' | 'children'> {
  icon: ReactNode
  label: string
  active: boolean
}

export const IconToggleButton = ({ icon, label, active, className, ...buttonProps }: IconToggleButtonProps) => {
  return (
    <button
      aria-label={label}
      title={label}
      {...buttonProps}
      type="button"
      className={clsx(styles.button, active && styles.active, className)}
    >
      {icon}
    </button>
  )
}
