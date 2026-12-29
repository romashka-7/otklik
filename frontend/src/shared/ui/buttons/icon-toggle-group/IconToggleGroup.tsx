import styles from './IconToggleGroup.module.css'
import type { ReactNode } from 'react'
import { IconToggleButton } from '@/shared/ui/buttons/icon-toggle-button'

export interface IconToggleItem {
  id: string
  label: string
  icon: ReactNode
  active: boolean
}

interface IconToggleGroupProps {
  label: string
  items: ReadonlyArray<IconToggleItem>
  onToggle: (id: string) => void
}

export const IconToggleGroup = ({ label, items, onToggle }: IconToggleGroupProps) => {
  return (
    <div className={styles.group} role="group" aria-label={label}>
      {items.map((item) => (
        <IconToggleButton
          key={item.id}
          icon={item.icon}
          label={item.label}
          active={item.active}
          aria-pressed={item.active}
          onClick={() => onToggle(item.id)}
        />
      ))}
    </div>
  )
}
