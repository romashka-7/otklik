import styles from './SearchField.module.css'
import clsx from "clsx";
import {SearchIcon} from "@/shared/assets/icons";
import fieldStyles from "../field-control.module.css";

interface SearchFieldProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
}

export const SearchField = ({value, onChange, placeholder}: SearchFieldProps) => {
  return (
    <label className={styles.container}>
      <SearchIcon aria-hidden="true" className={styles.icon}/>
      <input
        type="search"
        className={clsx(fieldStyles.control, styles.input)}
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}
