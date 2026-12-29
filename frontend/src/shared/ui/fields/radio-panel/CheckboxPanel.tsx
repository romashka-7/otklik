import styles from './CheckboxPanel.module.css'
import {RadioButton} from "@/shared/ui/fields/radio-button";
import clsx from "clsx";

interface CheckboxPanelProps<T extends string> {
  title: string
  values: {
    name: string
    description: string
    value: T
    disabled?: boolean
  }[]
  currentValue: T
  setValue: (value: T) => void
  checkBoxGroup: string
}

export const CheckboxPanel = <T extends string>({checkBoxGroup, title, currentValue, values, setValue}: CheckboxPanelProps<T>) => {

  return (
    <div className={styles.main}>
      <p>
        {title}
      </p>
      {
        values.map((value, index) => {

          const isActive = value.value == currentValue
          const isDisabled = Boolean(value.disabled)
          return (
            <div
              key={index}
              aria-disabled={isDisabled || undefined}
              className={
              clsx(
                styles.box,
                isActive && styles.isActive,
                isDisabled && styles.disabled,
              )}
              onClick={() => {
                if (!isDisabled) setValue(value.value)
              }}
            >
              <RadioButton
                name={checkBoxGroup}
                value={value.value}
                checked={isActive}
                disabled={isDisabled}
                onChange={() => {
                  if (!isDisabled) setValue(value.value)
                }}
              />
              <div className={styles.textContainer}>
                <p>
                  {value.name}
                </p>
                <p>
                  {value.description}
                </p>
              </div>
            </div>
          )

        })
      }
    </div>
  )
}
