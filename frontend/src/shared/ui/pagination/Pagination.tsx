import styles from './Pagination.module.css'
import clsx from "clsx";
import {ArrowLeftIcon, ArrowRightIcon} from "@/shared/assets/icons";

interface PaginationProps {
  page: number
  size: number
  total: number
  onChange: (page: number) => void
  disabled?: boolean
  className?: string
}

export const Pagination = ({page, size, total, onChange, disabled, className}: PaginationProps) => {
  const from = total === 0 ? 0 : page * size + 1
  const to = Math.min((page + 1) * size, total)
  const isFirst = page === 0
  const isLast = to >= total

  return (
    <nav className={clsx(styles.pagination, className)} aria-label="Страницы">
      <p className={styles.range}>{from}–{to} из {total}</p>
      <div className={styles.buttons}>
        <button
          type="button"
          className={styles.button}
          aria-label="Предыдущая страница"
          disabled={disabled || isFirst}
          onClick={() => onChange(page - 1)}
        >
          <ArrowLeftIcon aria-hidden="true"/>
        </button>
        <button
          type="button"
          className={styles.button}
          aria-label="Следующая страница"
          disabled={disabled || isLast}
          onClick={() => onChange(page + 1)}
        >
          <ArrowRightIcon aria-hidden="true"/>
        </button>
      </div>
    </nav>
  )
}
