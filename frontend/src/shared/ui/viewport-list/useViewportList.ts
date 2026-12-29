import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

type ViewportListOptions = number | {
  fixedPageSize?: number
  fixedRows?: number
}

// Размер строки и число колонок заданы раскладкой списка в CSS.
export function useViewportList(options?: ViewportListOptions) {
  const fixedPageSize = typeof options === 'number' ? options : options?.fixedPageSize
  const fixedRows = typeof options === 'number' ? undefined : options?.fixedRows
  const listRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(() => (fixedRows !== undefined ? fixedRows * 3 : 1))
  const [search, setSearch] = useSearchParams()
  const requestedPage = Number(search.get('page') ?? 1)
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 21_474_836
    ? requestedPage - 1
    : 0

  useLayoutEffect(() => {
    if (fixedPageSize !== undefined) return
    const list = listRef.current
    if (!list) return

    const measure = () => {
      const style = getComputedStyle(list)
      const columns = Math.max(1, Number(style.getPropertyValue('--list-columns')) || 1)
      if (fixedRows !== undefined) {
        setSize(Math.min(100, fixedRows * columns))
        return
      }
      const rowHeight = parseFloat(style.getPropertyValue('--list-row-height'))
      if (!rowHeight) return
      const gap = parseFloat(style.getPropertyValue('--list-row-gap'))
      const heading = parseFloat(style.getPropertyValue('--list-heading-height')) || 0
      const rows = Math.max(1, Math.floor((list.clientHeight - heading + gap) / (rowHeight + gap)))
      setSize(Math.min(100, rows * columns))
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    return () => observer.disconnect()
  }, [fixedPageSize, fixedRows])

  const setPage = useCallback((page: number, replace = false) => {
    setSearch((current) => {
      const next = new URLSearchParams(current)
      if (page === 0) next.delete('page')
      else next.set('page', String(page + 1))
      return next
    }, { replace })
  }, [setSearch])

  return { listRef, page, size: fixedPageSize ?? size, setPage }
}
