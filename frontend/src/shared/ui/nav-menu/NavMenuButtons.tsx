import styles from './NavMenu.module.css'
import clsx from "clsx";

interface NavMenuProps {
  state: string,
  setState: (state: string) => void,
  options: {
    name: string,
    count?: number,
    disabled?: boolean
  }[],
}

export const NavMenuButtons = ({state, options, setState}: NavMenuProps) => {
  return (
    <div className={styles.container}>
      {
        options.map((option) => (
          <button
            key={option.name}
            type="button"
            disabled={option.disabled}
            aria-pressed={option.name === state}
            className={
              clsx(
                styles.button,
                option.name === state && styles.active
              )
            }
            onClick={() => setState(option.name)}
          >
            <p>
              {option.name}
            </p>
            {
              option.count ? <p>{option.count}</p> : null
            }
          </button>
        ))
      }
    </div>
  )
}
