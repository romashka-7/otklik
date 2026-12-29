import { useEffect } from 'react'
import clsx from 'clsx'
import { Pagination } from '@/shared/ui/pagination'
import styles from './ViewportList.module.css'

interface ViewportPaginationProps {
  page: number
  size: number
  total?: number
  isLoading?: boolean
  className?: string
  setPage: (page: number, replace?: boolean) => void
}

export function ViewportPagination({ page, size, total, setPage, isLoading, className }: ViewportPaginationProps) {
  const lastPage = total === undefined ? page : Math.max(0, Math.ceil(total / size) - 1)
  useEffect(() => {
    if (!isLoading && page > lastPage) setPage(lastPage, true)
  }, [isLoading, lastPage, page, setPage])

  return (
    <div className={clsx(styles.pagination, className)}>
      {total !== undefined && total > 0 && (
        <Pagination page={Math.min(page, lastPage)} size={size} total={total} onChange={setPage} disabled={isLoading} />
      )}
    </div>
  )
}
