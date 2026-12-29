import styles from './PopupMenu.module.css'
import {type ReactNode, useId} from "react";
import clsx from "clsx";

interface PopupMenuProps {
  children?: ReactNode,
  trigger: ReactNode
  triggerLabel?: string
  triggerClassName?: string
}

export const PopupMenu = ({children, trigger, triggerLabel, triggerClassName}: PopupMenuProps) => {

  const id = useId()

  return (
    <>
      <button
        className={clsx(styles.trigger, triggerClassName)}
        aria-label={triggerLabel}
        type="button"
        popoverTarget={id}
        onClick={(e) => {
          e.stopPropagation()
        }}
      >
        {trigger}
      </button>

      <div
        className={styles.popup}
        role='menu'
        popover='auto'
        id={id}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </>
  )
}

PopupMenu.Row = ({name, icon, onClick, disabled}: {name: string, icon?: ReactNode, onClick: () => void, disabled?: boolean}) => {
  return (
    <button
      type="button"
      disabled={disabled}
      className={clsx(styles.row, disabled && styles.disabled)}
      onClick={(e) => {
        e.stopPropagation()
        e.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
        onClick()
      }}
    >
      {icon}
      {name}
    </button>
  )
}
