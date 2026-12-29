import styles from './RadioButton.module.css'

interface CheckBoxProps {
  name: string
  value: string
  checked: boolean
  onChange: () => void
  disabled?: boolean
}

export const RadioButton = ({name, checked, onChange, value, disabled}: CheckBoxProps) => {
  return (
    <label className={styles.radioButton}>
      <input
        className={styles.radio}
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        value={value}
        disabled={disabled}
      />
    </label>

  )
}
