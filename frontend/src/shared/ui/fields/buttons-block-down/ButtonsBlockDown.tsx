import styles from './ButtonsBlockDown.module.css'
import {Button} from "@/shared/ui/buttons/blue-button";

interface ButtonsBlockDownProps {
  acceptTitle: string
  onAccept: () => void
  cancelTitle: string
  onCancel: () => void
  disabled?: boolean
}

export const ButtonsBlockDown = ({onAccept, onCancel, acceptTitle, cancelTitle, disabled}: ButtonsBlockDownProps) => {
  return (
    <div className={styles.buttonBlock}>
      <Button
        type={'ghost'}
        onClick={onCancel}
        size={'M'}
        label={cancelTitle}
        disabled={disabled}
      />
      <Button
        type={'primary'}
        onClick={onAccept}
        size={'M'}
        label={acceptTitle}
        disabled={disabled}
      />
    </div>
  )
}
