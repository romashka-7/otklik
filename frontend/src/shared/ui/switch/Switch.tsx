import styles from './Switch.module.css'
import clsx from "clsx";

interface SwitchProps {
  state: string,
  setState: (state: string) => void,
  options: string[],
}

export const Switch = ({state, options, setState}: SwitchProps) => {
  return (
    <div className={styles.container}>
      {
        options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === state}
            className={
              clsx(
                styles.button,
                option === state && styles.active
              )
            }
            onClick={() => setState(option)}
          >
            {option}
          </button>
        ))
      }
    </div>
  )
}
