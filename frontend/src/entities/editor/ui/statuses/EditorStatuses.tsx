import styles from './EditorStatuses.module.css'

import {CheckIcon} from "@/shared/assets/icons";
import {AlertIcon} from "@/shared/assets/icons";
import {LockIcon} from "@/shared/assets/icons";
import type {ReactNode} from "react";
import clsx from "clsx";

type Statuses = 'SAVED' | 'ERROR' | 'ONLY_READ' | 'NOT_SAVED'

interface EditorStatusesProps {
  type?: Statuses
}

const statuses: Record<Statuses, ReactNode> = {
  SAVED:
    <div className={clsx(
      styles.label,
      styles.check
    )}>
      <CheckIcon/> Сохранено
    </div>,
  ERROR:
    <div className={clsx(
      styles.label,
      styles.error
    )}>
      <AlertIcon/>
      Ошибка сохранения
    </div>,
  ONLY_READ:
    <div className={clsx(
      styles.label,
      styles.lock
    )}>
      <LockIcon/>
      Только просмотр
    </div>,
  NOT_SAVED:
    <div className={clsx(
      styles.label
    )}>
      Есть несохранённые изменения
    </div>,
}

export const EditorStatuses = ({type}: EditorStatusesProps) => {
  return type ? statuses[type] : null
}
