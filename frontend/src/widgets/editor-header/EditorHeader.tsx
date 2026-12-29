import { ArrowLeftIcon } from '@/shared/assets/icons'
import { Switch } from '@/shared/ui/switch'
import { Button } from '@/shared/ui/buttons/blue-button'
import { Select } from '@/shared/ui/fields/select'
import styles from './EditorHeader.module.css'

export interface EditorHeaderProps {
  editorType: string
  setEditorType: (mode: string) => void
  previewDevice: string
  setPreviewDevice: (device: string) => void
  name: string
  subject: string
  onBack: () => void
  backLabel: string
  onSave: () => void
  saveLabel: string
  disabled?: boolean
  secondaryActions?: { label: string; onClick: () => void }[]
}

const editorTypes = ['Визуальный', 'HTML']
const previewDevices = [
  { value: 'desktop', label: 'Компьютер' },
  { value: 'mobile', label: 'Телефон' },
]

export function EditorHeader({
  editorType, setEditorType, previewDevice, setPreviewDevice, name, subject, onBack, backLabel, onSave, saveLabel,
  disabled, secondaryActions,
}: EditorHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.container}>
        <Button type="plain" aria-label={backLabel} className={styles.backButton} onClick={onBack}>
          <ArrowLeftIcon />
        </Button>
        <div className={styles.mainInfo}>
          <p title={name}>{name}</p>
          <p title={subject || undefined}>{subject}</p>
        </div>
      </div>
      <div className={styles.actions}>
        <Switch state={editorType} setState={setEditorType} options={editorTypes} />
        <Select
          aria-label="Размер предпросмотра письма"
          options={previewDevices}
          value={previewDevice}
          onChange={(event) => setPreviewDevice(event.currentTarget.value)}
        />
        {secondaryActions?.map(({ label, onClick }) => (
          <Button key={label} type="secondary" size="S" onClick={onClick} label={label} disabled={disabled} />
        ))}
        <Button type="primary" size="S" onClick={onSave} label={saveLabel} disabled={disabled} />
      </div>
    </header>
  )
}
