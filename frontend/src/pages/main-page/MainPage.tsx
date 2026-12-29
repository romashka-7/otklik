import styles from './MainPage.module.css'
import {Header} from "@/widgets/header";
import {useLayoutEffect, useRef} from 'react'
import {Outlet, useLocation} from "react-router";

export const MainPage = () => {
  const contentRef = useRef<HTMLDivElement>(null)
  const { pathname, search } = useLocation()

  useLayoutEffect(() => {
    contentRef.current?.scrollTo(0, 0)
  }, [pathname, search])

  return (
    <div className={styles.main}>
      <Header />
      <div ref={contentRef} className={styles.content} role="region" aria-label="Содержимое страницы" tabIndex={0}>
        <Outlet />
      </div>
    </div>
  )
}
