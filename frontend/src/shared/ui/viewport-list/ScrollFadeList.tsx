import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import clsx from 'clsx'
import styles from './ViewportList.module.css'

interface ScrollFadeListProps {
  ref?: Ref<HTMLDivElement>
  className?: string
  scrollResetKey?: string | number
  children: ReactNode
}

export function ScrollFadeList({ ref, className, scrollResetKey, children }: ScrollFadeListProps) {
  const localRef = useRef<HTMLDivElement | null>(null)
  const [canScrollUp, setCanScrollUp] = useState(false)
  const [canScrollDown, setCanScrollDown] = useState(false)

  const setRefs = useCallback((node: HTMLDivElement | null) => {
    localRef.current = node
    if (typeof ref === 'function') {
      ref(node)
    } else if (ref) {
      ref.current = node
    }
  }, [ref])

  const updateFade = useCallback(() => {
    const el = localRef.current
    if (!el) return
    setCanScrollUp(el.scrollTop > 2)
    setCanScrollDown(el.scrollTop + el.clientHeight < el.scrollHeight - 2)
  }, [])

  useEffect(() => {
    const el = localRef.current
    if (!el) return
    el.scrollTop = 0
    updateFade()
  }, [scrollResetKey, updateFade])

  useEffect(() => {
    const el = localRef.current
    if (!el) return
    updateFade()
    const resizeObserver = new ResizeObserver(updateFade)
    resizeObserver.observe(el)
    const mutationObserver = new MutationObserver(updateFade)
    mutationObserver.observe(el, { childList: true, subtree: true })
    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
    }
  }, [updateFade])

  return (
    <div className={styles.scrollFadeWrap}>
      <div
        ref={setRefs}
        className={clsx(styles.results, styles.scrollFadeContent, className)}
        onScroll={updateFade}
      >
        {children}
      </div>
      <div className={clsx(styles.fadeTop, canScrollUp && styles.fadeVisible)} aria-hidden="true" />
      <div className={clsx(styles.fadeBottom, canScrollDown && styles.fadeVisible)} aria-hidden="true" />
    </div>
  )
}
