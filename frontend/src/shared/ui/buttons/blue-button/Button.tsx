import styles from './Button.module.css'
import clsx from "clsx";
import type { ComponentPropsWithoutRef, ReactNode } from 'react'

interface BlueButtonProps extends Omit<ComponentPropsWithoutRef<'button'>, 'type'> {
  type: 'primary' | 'secondary' | 'ghost' | 'plain'
  htmlType?: ComponentPropsWithoutRef<'button'>['type']
  size?: 'M' | 'S'
  label?: string
  icon?: ReactNode
  iconPosition?: 'left' | 'right'
}

export const Button = ({
  type,
  htmlType = 'button',
  className,
  size,
  label,
  icon,
  iconPosition = 'left',
  children,
  ...buttonProps
}: BlueButtonProps) => {
  const content = children ?? label
  const isIconOnly = Boolean(icon) && !content

  return (
    <button
      {...buttonProps}
      className={clsx(
        type !== 'plain' && [styles.button, styles[type], size && styles[size], isIconOnly && styles.iconOnly],
        className
      )}
      type={htmlType}
    >
      {icon && iconPosition === 'left' && <span className={styles.icon} aria-hidden="true">{icon}</span>}
      {content}
      {icon && iconPosition === 'right' && <span className={styles.icon} aria-hidden="true">{icon}</span>}
    </button>
  )
}
