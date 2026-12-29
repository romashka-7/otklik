import styles from './ChipList.module.css'
import {type ReactNode, useCallback, useLayoutEffect, useRef, useState} from "react";

interface ChipListProps {
  children: ReactNode
  maxRows?: number
}

const countRows = (widths: number[], gap: number, width: number) => {
  let rows = 1
  let line = 0
  for (const w of widths) {
    if (line > 0 && line + gap + w > width) {
      rows++
      line = w
    } else {
      line = line > 0 ? line + gap + w : w
    }
  }
  return rows
}

const widthForRows = (widths: number[], gap: number, available: number, maxRows: number) => {
  if (widths.length === 0 || countRows(widths, gap, available) <= maxRows) return null

  let lo = Math.floor(available)
  let hi = Math.ceil(widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1))  // всё в одну строку
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (countRows(widths, gap, mid) <= maxRows) hi = mid
    else lo = mid + 1
  }
  return lo + 1   // запас на дробные пиксели при раскладке
}

export const ChipList = ({children, maxRows = 2}: ChipListProps) => {
  const scrollRef = useRef<HTMLDivElement>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState<number | null>(null)

  const fit = useCallback(() => {
    const scroll = scrollRef.current
    const row = rowRef.current
    if (!scroll || !row) return
    const widths = Array.from(row.children, el => el.getBoundingClientRect().width)
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0
    setWidth(widthForRows(widths, gap, scroll.clientWidth, maxRows))
  }, [maxRows])

  useLayoutEffect(() => {
    fit()
  })

  useLayoutEffect(() => {
    const scroll = scrollRef.current
    if (!scroll) return
    const observer = new ResizeObserver(fit)
    observer.observe(scroll)
    return () => observer.disconnect()
  }, [fit])

  return (
    <div ref={scrollRef} className={styles.scroll}>
      <div ref={rowRef} className={styles.row} style={width ? {width} : undefined}>
        {children}
      </div>
    </div>
  )
}
