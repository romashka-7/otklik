import styles from './EmptyState.module.css'

import {FolderIcon} from "@/shared/assets/icons";
import {Button} from "@/shared/ui/buttons/blue-button";
import type { ComponentType, SVGProps } from 'react'

interface EmptyStateProps {
  title: string
  description?: string
  buttonText?: string
  onClick?: () => void
  icon?: ComponentType<SVGProps<SVGSVGElement>>
}

export const EmptyState = ({title, description, onClick, buttonText, icon: Icon = FolderIcon}: EmptyStateProps) => {
  return (
    <div className={styles.main}>
      <Icon className={styles.icon} aria-hidden="true"/>
      <h2>
        {title}
      </h2>
      {description && <p>{description}</p>}
      {
        buttonText && onClick && <Button
          type={'primary'}
          size={'M'}
          label={buttonText}
          onClick={onClick}
        />
      }
    </div>
  )
}
