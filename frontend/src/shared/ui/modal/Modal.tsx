import styles from './Modal.module.css'
import { type ReactNode, useEffect, useRef } from 'react'
import clsx from "clsx";
import {CloseIcon} from "@/shared/assets/icons";

interface ModalProps {
  onClose: () => void,
  children?: ReactNode,
  className?: string,
  labelledBy?: string,
  variant?: 'center' | 'drawer'
}

export const Modal = ({children, onClose, className, labelledBy, variant = 'center'}: ModalProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const isOverlayClicked = useRef(false)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className={clsx(styles.dialog, variant === 'drawer' && styles.drawer)}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => {
        isOverlayClicked.current = e.target === e.currentTarget
      }}
      onMouseUp={(e) => {
        if (isOverlayClicked.current && e.target === e.currentTarget) {
          onClose()
        }
        isOverlayClicked.current = false
      }}
    >
      <div className={clsx(styles.modalMain, variant === 'drawer' && styles.drawerMain, className)}>
        {children}
      </div>
    </dialog>
  )
}

Modal.Header = ({title, description, titleId}: {title: string, description?: string, titleId?: string}) => {
  return (
    <header className={styles.header}>
      <h2 id={titleId}>
        {title}
      </h2>
      {
        description && <p>
          {description}
        </p>
      }
    </header>
  )
}

Modal.DrawerHeader = ({eyebrow, title, titleId, onClose}: {eyebrow?: string, title: string, titleId?: string, onClose: () => void}) => {
  return (
    <div className={styles.drawerHeader}>
      <div className={styles.drawerHeaderText}>
        {eyebrow && <p title={eyebrow}>{eyebrow}</p>}
        <h2 id={titleId} title={title}>{title}</h2>
      </div>
      <button type="button" onClick={onClose} aria-label="Закрыть"><CloseIcon/></button>
    </div>
  )
}

Modal.DrawerTabs = ({children}: {children?: ReactNode}) => {
  return (
    <div className={styles.drawerTabs}>
      {children}
    </div>
  )
}

Modal.Body = ({children, className}: {children?: ReactNode, className?: string}) => {
  return (
    <div className={clsx(styles.body, className)}>
      {children}
    </div>
  )
}

Modal.Footer = ({children}: {children?: ReactNode}) => {
  return (
    <footer className={styles.footer}>
      {children}
    </footer>
  )
}



