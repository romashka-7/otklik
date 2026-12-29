import styles from './ProjectCard.module.css'
import {ArrowRightIcon, CloseIcon, EditIcon, MailIcon, MoreVerticalIcon, UsersIcon} from "@/shared/assets/icons";
import {PopupMenu} from "@/shared/ui/tooltip";

interface ProjectCardProps {
  name: string,
  description: string | null,
  onClick?: () => void,
  onEdit?: () => void,
  onAddSender?: () => void,
  onManageGroups?: () => void,
  onDelete?: () => void,
}

export const ProjectCard = ({name, description, onClick, onEdit, onAddSender, onManageGroups, onDelete}: ProjectCardProps) => {
  const hasMenu = Boolean(onEdit || onAddSender || onManageGroups || onDelete)

  return (
    <div className={styles.card} onClick={onClick}>
      <div className={styles.headerRow}>
        <div className={styles.textContainer}>
          <h3>
            {name}
          </h3>
          {description && (
            <p>
              {description}
            </p>
          )}
        </div>
        {hasMenu && (
          <PopupMenu
            trigger={<MoreVerticalIcon aria-hidden="true"/>}
            triggerLabel={`Действия проекта «${name}»`}
            triggerClassName={styles.menuTrigger}
          >
            {onEdit && (
              <PopupMenu.Row name="Редактировать" icon={<EditIcon/>} onClick={onEdit}/>
            )}
            {onAddSender && (
              <PopupMenu.Row name="Добавить отправителя" icon={<MailIcon/>} onClick={onAddSender}/>
            )}
            {onManageGroups && (
              <PopupMenu.Row name="Группы получателей" icon={<UsersIcon/>} onClick={onManageGroups}/>
            )}
            {onDelete && (
              <PopupMenu.Row name="Удалить проект" icon={<CloseIcon/>} onClick={onDelete}/>
            )}
          </PopupMenu>
        )}
      </div>

      <button
        type="button"
        className={styles.button}
        aria-label={`Открыть проект «${name}»`}
      >
        <ArrowRightIcon/>
      </button>
    </div>
  )
}
