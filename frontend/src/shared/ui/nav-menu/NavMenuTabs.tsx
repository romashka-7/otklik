import styles from './NavMenu.module.css'
import {NavLink} from "react-router";
import clsx from "clsx";

interface NavMenuTabsProps {
  tabs: {
    to: string,
    label: string
  }[]
}

export const NavMenuTabs = ({tabs}: NavMenuTabsProps) => {
  return (
    <div className={styles.container}>
      {
        tabs.map((option) => (
          <NavLink
            to={option.to}
            key={option.label}
            className={({ isActive }) => clsx(styles.button, isActive && styles.active)}
          >
            <p>
              {option.label}
            </p>
          </NavLink>
        ))
      }
    </div>
  )
}
