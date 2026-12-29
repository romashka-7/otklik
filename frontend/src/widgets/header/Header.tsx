import styles from './Header.module.css'
import {PlusOne} from "@/shared/assets/svg";
import {Button} from "@/shared/ui/buttons/blue-button";
import {Link} from "react-router";
import {useLogout} from "@/entities/session";
import {useAuthStore} from "@/entities/session/model/auth-store.ts";
import {NavMenuTabs} from "@/shared/ui/nav-menu";
import {ROUTES} from "@/shared/config";

export const Header = () => {

  const NAV = [
    { to: ROUTES.PROJECTS.BASE, label: 'Проекты' },
    { to: ROUTES.TEMPLATES.BASE, label: 'Шаблоны' },
    { to: ROUTES.STATISTICS.BASE, label: 'Статистика' },
  ]


  const {mutate} = useLogout()
  const user = useAuthStore((state) => state.user)
  const login = user?.login ?? 'Не задано'

  const handleLogOut = () => {
    mutate()
  }

  return (
    <header className={styles.header}>
      <div className={styles.lock}>
        <div className={styles.leftContainer}>
          <Link className={styles.logoContainer} to={ROUTES.PROJECTS.BASE}>
            <PlusOne
              className={styles.logo}
            />
            <h3>Отклик</h3>
          </Link>

          <div className={styles.nav}>
            <NavMenuTabs tabs={NAV}/>
          </div>
        </div>

        <div className={styles.rightContainer}>
          <p className={styles.user}>
            {login}
          </p>
          <Button
            type="ghost"
            size="S"
            label={'Выйти'}
            onClick={handleLogOut}
          />
        </div>
      </div>
    </header>
  )
}
