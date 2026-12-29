import styles from './GroupList.module.css'
import {useEffect, useMemo} from "react";
import {Checkbox} from "@/shared/ui/fields/checkbox";
import {Button} from "@/shared/ui/buttons/blue-button";
import {Pagination} from "@/shared/ui/pagination";
import {CloseIcon} from "@/shared/assets/icons";
import {SkeletonGroup, SkeletonRows, type SkeletonRowConfig} from "@/shared/ui/skeleton";
import type {Group} from "../../model/types";
import {PAGE_SIZE, useGroups} from "../../api/query";

const GROUP_SKELETON_ROWS: readonly SkeletonRowConfig[] = [
  {primaryWidth: '58%', leadingBox: true},
  {primaryWidth: '44%', leadingBox: true},
  {primaryWidth: '68%', leadingBox: true},
  {primaryWidth: '50%', leadingBox: true},
  {primaryWidth: '40%', leadingBox: true},
]

interface GroupListProps {
  projectId: number
  /** Строка поиска — уже с задержкой, каждый новый q — новый запрос */
  search?: string
  page: number
  onPageChange: (page: number) => void
  selectedIds: number[]
  onToggle: (id: number) => void
  /** Сообщает загруженные группы — чтобы чипы «Выбрано» знали их названия */
  onItemsLoaded?: (items: Group[]) => void
  onDelete?: (group: Group) => void
}

export const GroupList = ({projectId, search = '', page, onPageChange, selectedIds, onToggle, onItemsLoaded, onDelete}: GroupListProps) => {
  const q = search.trim()
  const {data, isLoading, isError, refetch, isPlaceholderData} = useGroups(projectId, q, page)

  const selected = useMemo(() => new Set(selectedIds), [selectedIds])

  // Сообщаем родителю загруженную страницу. onItemsLoaded в зависимостях честно:
  // у вкладок это стабильный колбэк из useCallback, а если передадут новую функцию,
  // повторный вызов безопасен — merge в useRecipientNames ничего не меняет, если имена те же
  useEffect(() => {
    if (data) onItemsLoaded?.(data.items)
  }, [data, onItemsLoaded])

  if (isLoading) return (
    <SkeletonGroup label="Загружаем группы…">
      <SkeletonRows bordered rows={GROUP_SKELETON_ROWS} />
    </SkeletonGroup>
  )

  if (isError && !data) return (
    <div className={styles.state}>
      <p>Не удалось загрузить группы</p>
      <Button type="secondary" size="S" label="Повторить" onClick={() => refetch()}/>
    </div>
  )

  if (!data || data.items.length === 0) return (
    <p className={styles.state}>{q ? 'Ничего не найдено' : 'В проекте пока нет групп'}</p>
  )

  return (
    <div className={styles.main}>
      {/* пока грузится другая страница, прежняя остаётся на экране, но приглушена */}
      <ul className={styles.list} aria-busy={isPlaceholderData} data-stale={isPlaceholderData || undefined}>
        {
          data.items.map(group => (
            <li key={group.id} className={styles.row}>
              <div className={styles.rowContent}>
                <Checkbox checked={selected.has(group.id)} onChange={() => onToggle(group.id)}>
                  {group.name}
                </Checkbox>
                {onDelete && (
                  <button
                    type="button"
                    className={styles.deleteButton}
                    aria-label={`Удалить группу «${group.name}»`}
                    onClick={() => onDelete(group)}
                  >
                    <CloseIcon/>
                  </button>
                )}
              </div>
            </li>
          ))
        }
      </ul>

      <Pagination
        className={styles.pagination}
        page={page}
        size={PAGE_SIZE}
        total={data.totalElements}
        onChange={onPageChange}
        disabled={isPlaceholderData}
      />
    </div>
  )
}
