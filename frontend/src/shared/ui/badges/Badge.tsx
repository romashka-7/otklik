import styles from './Badge.module.css'
import clsx from "clsx";

export type BadgeColor = 'gray' | 'blue' | 'green' | 'red'

interface BadgeProps {
  color: BadgeColor
  text: string;
}

export const Badge = ({color, text}: BadgeProps) => {
  return (
    <label
      className={clsx(styles[color], styles.badge) }
    >
      {text}
    </label>
  )
}
