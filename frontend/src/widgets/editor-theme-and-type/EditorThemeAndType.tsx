import styles from './EditorThemeAndType.module.css'
import {InputLabel} from "@/shared/ui/fields/input-label";
import {Switch} from "@/shared/ui/switch";
import type {SendMode} from "@/entities/campaigns";
import {getSendModeLabel} from "@/entities/campaigns/lib/labels";
import {Select} from "@/shared/ui/fields/select";

interface EditorThemeAndTypeProps {
  mailTheme: string,
  setMailTheme: (value: string) => void,

  mainType: SendMode,
  setMainType: (state: SendMode) => void,


  sendersOptions: readonly {
    value: string,
    label: string
  }[]
  sender: string,
  setSender: (value: string) => void,
}

export const EditorThemeAndType = ({mailTheme, mainType, setMainType, setMailTheme, sendersOptions, sender, setSender}: EditorThemeAndTypeProps) => {
  return (
    <div className={styles.container}>
      <div className={styles.theme}>
        <p>
          Тема письма
        </p>
        <InputLabel
          value={mailTheme}
          onChange={(e) => setMailTheme(e.target.value)}
          type={'Input'}
          placeholder={'Введите тему письма'}
          inputMode={'text'}
          fullWidth
        />
      </div>
      <div className={styles.theme}>
        <p>
          Отправитель письма
        </p>
        <Select
          options={sendersOptions}
          value={sender}
          onChange={(e) => setSender(e.currentTarget.value)}
        />
      </div>
      <div className={styles.type}>
        <p>
          Режим
        </p>
        <Switch
          state={getSendModeLabel(mainType)}
          setState={(label) => setMainType(label === 'Общая' ? 'COMMON' : 'INDIVIDUAL')}
          options={['Общая', 'Индивидуальная']}
        />
      </div>
    </div>
  )
}
