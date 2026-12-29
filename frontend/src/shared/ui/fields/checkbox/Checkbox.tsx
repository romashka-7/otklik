import styles from './Checkbox.module.css'
import {CheckSimpleIcon, DashIcon} from "@/shared/assets/icons";
import {type ReactNode, useEffect, useRef} from "react";

interface CheckBoxProps {
  checked: boolean
  onChange: (checked: boolean) => void
  indeterminate?: boolean
  disabled?: boolean
  name?: string
  children?: ReactNode
}

export const Checkbox = ({checked, onChange, indeterminate = false, disabled, name, children}: CheckBoxProps) => {

  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate]);

  return (
    <label className={styles.label}>
      <span className={styles.box}>
        <input
          ref={ref}
          type="checkbox"
          className={styles.input}
          checked={checked}
          disabled={disabled}
          name={name}
          onChange={(e) => onChange(e.target.checked)}
        />
        {indeterminate
          ? <DashIcon className={styles.icon}/>
          : checked && <CheckSimpleIcon className={styles.icon}/>}
      </span>
      {children && <span className={styles.text}>{children}</span>}
    </label>
  )
}
