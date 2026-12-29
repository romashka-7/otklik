import { mailVariables, type MailVariableToken } from '../../model/mail-variables'
import { Button } from '@/shared/ui/buttons/blue-button'
import styles from './VariablesPanel.module.css'

interface VariablesPanelProps {
  isEditingText: boolean
  onInsert: (token: MailVariableToken) => void
  onDragStart: (token: MailVariableToken) => void
  onDragEnd: () => void
}

export function VariablesPanel({ isEditingText, onInsert, onDragStart, onDragEnd }: VariablesPanelProps) {
  return (
    <section className={styles.panel} aria-label="Переменные">
      <div className={styles.heading}>
        <h3>Переменные</h3>
        <p>Подставятся при отправке</p>
      </div>
      <ul className={styles.list}>
        {mailVariables.map(({ token, label }) => (
          <li key={token}>
            <Button
              type="plain"
              className={styles.variable}
              aria-label={`Вставить переменную «${label}»`}
              aria-disabled={!isEditingText}
              title={isEditingText ? 'Нажмите или перетащите в текст' : 'Перетащите в текст письма'}
              draggable
              onMouseDown={(event) => event.stopPropagation()}
              onClick={() => isEditingText && onInsert(token)}
              onDragStart={(event) => {
                event.dataTransfer.setData('text/plain', token)
                event.dataTransfer.effectAllowed = 'copy'
                onDragStart(token)
              }}
              onDragEnd={onDragEnd}
            >
              <code>{token}</code>
              <span>{label}</span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
