import {type Dispatch, type FormEvent, useState} from 'react'
import type {RecipientSelection, SelectionAction} from '@/entities/recipients'
import {Button} from '@/shared/ui/buttons/blue-button'
import {InputLabel} from '@/shared/ui/fields/input-label'
import {Notification} from '@/shared/ui/notification'
import styles from './SelectRecipients.module.css'

interface EmployeeEmailsTabProps {
  selection: RecipientSelection
  dispatch: Dispatch<SelectionAction>
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const EmployeeEmailsTab = ({selection, dispatch}: EmployeeEmailsTabProps) => {
  const [rawInput, setRawInput] = useState('')
  const [error, setError] = useState<string>()

  const handleAdd = (event?: FormEvent) => {
    event?.preventDefault()
    const tokens = rawInput
      .split(/[\s,;]+/)
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)

    if (tokens.length === 0) {
      setError('Введите email сотрудника')
      return
    }

    const invalid = tokens.find((token) => token.length > 255 || !EMAIL_RE.test(token))
    if (invalid) {
      setError(`Некорректный формат email: ${invalid}`)
      return
    }

    for (const email of tokens) {
      dispatch({type: 'addEmployeeEmail', email})
    }
    setRawInput('')
    setError(undefined)
  }

  return (
    <div className={styles.emailTab}>
      <Notification
        type="info"
        text="Сервер проверит каждый адрес по ограничениям проекта. В ограниченном проекте можно добавить только доступного сотрудника."
        fullWidth
      />

      <form className={styles.emailForm} onSubmit={handleAdd}>
        <div className={styles.emailInput}>
          <InputLabel
            type="Input"
            label="Личный email сотрудника"
            placeholder="anna@company.ru (можно несколько через запятую)"
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value)
              if (error) setError(undefined)
            }}
            error={error}
            fullWidth
          />
        </div>
        <Button
          type="secondary"
          size="M"
          htmlType="submit"
          label="Добавить"
        />
      </form>

      {selection.employeeEmails.length === 0 && (
        <p className={styles.filterHint}>
          Добавленные адреса появятся ниже в блоке «Выбрано» и будут объединены с остальными источниками.
        </p>
      )}
    </div>
  )
}
