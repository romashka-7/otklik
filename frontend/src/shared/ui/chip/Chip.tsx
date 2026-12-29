import styles from './Chip.module.css'
import {CloseIcon} from "@/shared/assets/icons";

interface ChipProps {
  label: string
  onRemove: () => void
}

export const Chip = ({label, onRemove}: ChipProps) => {
  return (
    <span className={styles.chip}>
      {label}
      <button
        type="button"
        className={styles.remove}
        aria-label={`Убрать: ${label}`}
        onClick={onRemove}
      >
        <CloseIcon aria-hidden="true" className={styles.icon}/>
      </button>
    </span>
  )
}
