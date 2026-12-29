import styles from './ColorPicker.module.css'
import clsx from 'clsx'
import { useId } from 'react'

interface ColorPickerProps {
  /** Current color as `#rrggbb`. */
  value: string
  presets: ReadonlyArray<string>
  onChange: (hex: string) => void
  customLabel?: string
  id?: string
}

export const ColorPicker = ({ value, presets, onChange, customLabel = 'Свой:', id }: ColorPickerProps) => {
  const generatedId = useId()
  const customId = id ?? generatedId
  const current = value.toLowerCase()

  return (
    <div className={styles.container}>
      <div className={styles.presets}>
        {presets.map((preset) => {
          const active = preset.toLowerCase() === current
          return (
            <button
              key={preset}
              type="button"
              className={clsx(styles.swatch, active && styles.active)}
              style={{ backgroundColor: preset }}
              aria-label={preset}
              title={preset}
              aria-pressed={active}
              onClick={() => onChange(preset)}
            />
          )
        })}
      </div>

      <label className={styles.custom} htmlFor={customId}>
        <span>{customLabel}</span>
        <input
          id={customId}
          className={styles.input}
          type="color"
          value={/^#[\da-f]{6}$/.test(current) ? current : '#000000'}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      </label>
    </div>
  )
}
