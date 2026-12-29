import type {RecipientGender} from '@/entities/recipients'
import {Select} from '@/shared/ui/fields/select'
import styles from './SelectRecipients.module.css'

interface GenderSelectProps {
  value: RecipientGender | null
  onChange: (gender: RecipientGender | null) => void
}

const ANY_GENDER = ''

const GENDER_OPTIONS = [
  {value: ANY_GENDER, label: 'Любой'},
  {value: 'M', label: 'Мужской'},
  {value: 'F', label: 'Женский'},
]

export const GenderSelect = ({value, onChange}: GenderSelectProps) => (
  <div className={styles.cityFilter}>
    <label>
      Пол для всех адресатов
      <Select
        options={GENDER_OPTIONS}
        value={value ?? ANY_GENDER}
        onChange={(e) => {
          const next = e.target.value
          onChange(next === 'M' || next === 'F' ? next : null)
        }}
      />
    </label>
    {value && (
      <p className={styles.filterHint}>Сотрудники без указанного пола будут исключены</p>
    )}
  </div>
)
