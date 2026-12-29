import styles from './InputLabel.module.css'
import fieldStyles from '../field-control.module.css'
import {
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  type FocusEventHandler,
  type KeyboardEventHandler,
  useId,
} from 'react'
import clsx from "clsx";

type TypeInput = 'Input' | 'TextArea'

interface InputLabelProps extends Pick<ComponentPropsWithoutRef<'input'>, 'id' | 'inputMode' | 'aria-describedby' | 'min' | 'max'> {
  value: string
  onChange: (e: ChangeEvent<HTMLInputElement> | ChangeEvent<HTMLTextAreaElement>) => void
  type: TypeInput
  inputType?: string
  label?: string
  placeholder?: string
  error?: string
  disabled?: boolean
  classNameInput?: string
  fullWidth?: boolean
  onBlur?: FocusEventHandler<HTMLInputElement | HTMLTextAreaElement>
  onKeyDown?: KeyboardEventHandler<HTMLInputElement | HTMLTextAreaElement>
}

export const InputLabel = ({
  id, classNameInput, fullWidth, type, value, onChange, label, placeholder, error, disabled, inputType,
  inputMode, min, max, onBlur, onKeyDown, 'aria-describedby': describedBy,
}: InputLabelProps) => {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`
  const controlProps = {
    id: inputId,
    value,
    onChange,
    onBlur,
    onKeyDown,
    disabled,
    placeholder,
    inputMode,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': [describedBy, error ? errorId : undefined].filter(Boolean).join(' ') || undefined,
  }

  return (
    <div className={clsx(styles.container, fullWidth && styles.fullWidth)}>
      {label && <label htmlFor={inputId}>{label}</label>}
      {type === 'TextArea' ? (
        <textarea
          {...controlProps}
          className={clsx(styles.textarea, classNameInput, error && styles.errorInput)}
        />
      ) : (
        <input
          {...controlProps}
          min={min}
          max={max}
          className={clsx(
            fieldStyles.control,
            styles.input,
            classNameInput,
            error && styles.errorInput,
          )}
          type={inputType}
        />
      )}
      {error && <p id={errorId} className={styles.errorLabel}>{error}</p>}
    </div>
  )
}
