import { type ReactNode, useId, useState } from 'react'
import { Select } from '@/shared/ui/fields/select'
import { InputLabel } from '@/shared/ui/fields/input-label'
import { ColorPicker } from '@/shared/ui/fields/color-picker'
import { IconToggleGroup } from '@/shared/ui/buttons/icon-toggle-group'
import { IconRadioGroup, type IconRadioOption } from '@/shared/ui/buttons/icon-radio-group'
import {
  BoldIcon,
  ItalicIcon,
  StrikethroughIcon,
  TextAlignCenterIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
  UnderlineIcon,
} from '@/shared/assets/icons'
import type { MailAlign, MailDecoration, MailProperties, MailProperty } from '../mail-properties'
import styles from './PropertiesPanel.module.css'

type FieldOf<K extends MailProperty['kind']> = Extract<MailProperty, { kind: K }>

const decorationButtons: Record<MailDecoration, { label: string; icon: ReactNode }> = {
  bold: { label: 'Жирный', icon: <BoldIcon /> },
  underline: { label: 'Подчёркнутый', icon: <UnderlineIcon /> },
  strikethrough: { label: 'Зачёркнутый', icon: <StrikethroughIcon /> },
  italic: { label: 'Курсив', icon: <ItalicIcon /> },
}

const alignOptions: IconRadioOption<MailAlign>[] = [
  { value: 'left', label: 'По левому краю', icon: <TextAlignLeftIcon /> },
  { value: 'center', label: 'По центру', icon: <TextAlignCenterIcon /> },
  { value: 'right', label: 'По правому краю', icon: <TextAlignRightIcon /> },
]

function normalizeValue(property: string, value: string) {
  const trimmed = value.trim()
  if (property !== 'font-size' && property !== 'padding') return trimmed

  return trimmed
    .replace(/(\d)\s+(px|pt|em|rem|%)(?=\s|$)/gi, '$1$2')
    .replace(/(^|\s)(\d+(?:\.\d+)?)(?=\s|$)/g, '$1$2px')
}

function TextField({ id, field }: { id: string; field: FieldOf<'text'> | FieldOf<'link'> }) {
  const [draft, setDraft] = useState<string | null>(null)
  const inputValue = draft ?? field.value
  const isStyle = field.kind === 'text'
  const normalized = isStyle ? normalizeValue(field.property, inputValue) : inputValue.trim()
  const invalid = isStyle && draft !== null && normalized !== '' && !CSS.supports(field.property, normalized)

  return (
    <InputLabel
      id={id}
      type="Input"
      fullWidth
      value={inputValue}
      inputMode={field.kind === 'link' ? 'url' : undefined}
      error={invalid ? 'Проверьте значение' : undefined}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={() => {
        if (draft === null || invalid) return
        if (normalized !== field.value) field.setValue(normalized)
        setDraft(null)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
        if (event.key === 'Escape') setDraft(null)
      }}
    />
  )
}

function SelectField({ id, field }: { id: string; field: FieldOf<'select'> }) {
  const options = [
    { value: '', label: 'По умолчанию' },
    ...field.options,
    ...(field.value && !field.options.some(({ value }) => value === field.value)
      ? [{ value: field.value, label: field.value }]
      : []),
  ]

  return (
    <Select
      id={id}
      options={options}
      value={field.value}
      onChange={(event) => field.setValue(event.currentTarget.value)}
    />
  )
}

function FieldControl({ id, field }: { id: string; field: MailProperty }) {
  switch (field.kind) {
    case 'text':
    case 'link':
      return <TextField id={id} field={field} />
    case 'select':
      return <SelectField id={id} field={field} />
    case 'color':
      return <ColorPicker value={field.value} presets={field.presets} onChange={field.setValue} />
    case 'decoration':
      return (
        <IconToggleGroup
          label={field.label}
          items={field.toggles.map(({ id: toggleId, active }) => ({ id: toggleId, active, ...decorationButtons[toggleId] }))}
          onToggle={(toggleId) => field.toggles.find((toggle) => toggle.id === toggleId)?.toggle()}
        />
      )
    case 'align':
      return <IconRadioGroup label={field.label} options={alignOptions} value={field.value} onChange={field.setValue} />
  }
}

function PropertyField({ field }: { field: MailProperty }) {
  const id = useId()
  // Button groups name themselves, so only single inputs get a <label>.
  const hasInput = field.kind === 'text' || field.kind === 'link' || field.kind === 'select'

  return (
    <div className={styles.row}>
      {hasInput
        ? <label className={styles.label} htmlFor={id}>{field.label}</label>
        : <span className={styles.label}>{field.label}</span>}
      <FieldControl id={id} field={field} />
    </div>
  )
}

export function PropertiesPanel({ properties }: { properties: MailProperties | null }) {
  return (
    <section className={styles.panel} aria-label="Свойства">
      <div className={styles.heading}>
        <h3>Свойства</h3>
        <p className={styles.description} aria-live="polite">
          {properties ? `Выбран блок: ${properties.label.toLocaleLowerCase('ru')}` : 'Выберите блок в письме'}
        </p>
      </div>

      {properties && (
        <div className={styles.fields} key={properties.id}>
          {properties.fields.map((field) => <PropertyField key={field.id} field={field} />)}
        </div>
      )}
    </section>
  )
}
