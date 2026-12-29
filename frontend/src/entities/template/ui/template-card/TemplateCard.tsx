import { CloseIcon, EditIcon, GlobeIcon, MoreVerticalIcon, SendIcon } from '@/shared/assets/icons'
import { MiniLetter } from '@/shared/assets/svg'
import { Badge } from '@/shared/ui/badges'
import { Button } from '@/shared/ui/buttons/blue-button'
import { PopupMenu } from '@/shared/ui/tooltip'
import styles from './TemplateCard.module.css'

interface TemplateCardProps {
  name: string
  updatedAt: string
  isPublic: boolean
  onUse: () => void
  onPreview: () => void
  onEdit?: () => void
  onChangeVisibility?: () => void
  onDelete?: () => void
}

export function TemplateCard({
  name, updatedAt, isPublic, onUse, onPreview, onEdit, onChangeVisibility, onDelete,
}: TemplateCardProps) {
  return (
    <article className={styles.card}>
      <Button type="plain" className={styles.miniLetter} onClick={onPreview} aria-label={`Просмотр: ${name}`}>
        <MiniLetter aria-hidden="true" />
      </Button>
      <div className={styles.body}>
        <div className={styles.text}>
          <h3>{name}</h3>
          <p>{updatedAt}</p>
        </div>
        <Badge color={isPublic ? 'blue' : 'gray'} text={isPublic ? 'Публичный' : 'Только проект'} />
        <div className={styles.footer}>
          <div className={styles.buttons}>
            <Button type="secondary" size="S" onClick={onUse} label="Использовать" />
            <Button type="ghost" size="S" onClick={onEdit ?? onPreview} label={onEdit ? 'Изменить' : 'Просмотр'} />
          </div>
          {onChangeVisibility && (
            <PopupMenu
              trigger={<MoreVerticalIcon aria-hidden="true" />}
              triggerLabel={`Действия шаблона «${name}»`}
              triggerClassName={styles.moreButton}
            >
              {onEdit && <PopupMenu.Row name="Изменить" onClick={onEdit} icon={<EditIcon />} />}
              <PopupMenu.Row
                name={isPublic ? 'Скрыть шаблон' : 'Сделать публичным'}
                onClick={onChangeVisibility}
                icon={<GlobeIcon />}
              />
              <PopupMenu.Row name="Создать рассылку" onClick={onUse} icon={<SendIcon />} />
              {onDelete && <PopupMenu.Row name="Удалить шаблон" onClick={onDelete} icon={<CloseIcon />} />}
            </PopupMenu>
          )}
        </div>
      </div>
    </article>
  )
}
