import {useId, useState} from 'react'
import {PAGE_SIZE, type Group, useGroups} from '@/entities/recipients'
import {CloseIcon, PlusIcon} from '@/shared/assets/icons'
import {useDebouncedValue} from '@/shared/lib/use-debounce'
import {Button} from '@/shared/ui/buttons/blue-button'
import {SearchField} from '@/shared/ui/fields/search-field'
import {Modal} from '@/shared/ui/modal'
import {Pagination} from '@/shared/ui/pagination'
import {SkeletonGroup, SkeletonRows, type SkeletonRowConfig} from '@/shared/ui/skeleton'
import {usePageFor} from '../model/usePageFor'
import {CreateGroupModal} from './CreateGroupModal'
import {DeleteGroupModal} from './DeleteGroupModal'
import styles from './ProjectGroupsModal.module.css'

interface ProjectGroupsModalProps {
  projectId: number
  projectName: string
  onClose: () => void
}

const MODAL_GROUP_SKELETON_ROWS: readonly SkeletonRowConfig[] = [
  {primaryWidth: '58%', trailingWidth: '20px'},
  {primaryWidth: '72%', trailingWidth: '20px'},
  {primaryWidth: '48%', trailingWidth: '20px'},
  {primaryWidth: '64%', trailingWidth: '20px'},
]

export const ProjectGroupsModal = ({projectId, projectName, onClose}: ProjectGroupsModalProps) => {
  const titleId = useId()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search).trim()
  const [page, setPage] = usePageFor(debouncedSearch)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Group | null>(null)

  const {data, isLoading, isError, refetch, isPlaceholderData} = useGroups(projectId, debouncedSearch, page)

  return (
    <Modal onClose={onClose} labelledBy={titleId}>
      <Modal.Header
        title={`Группы проекта «${projectName}»`}
        titleId={titleId}
        description="Создавайте и удаляйте группы получателей в рамках проекта."
      />
      <Modal.Body>
        <div className={styles.toolbar}>
          <div className={styles.search}>
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder="Поиск группы"
            />
          </div>
          <Button
            type="secondary"
            size="S"
            icon={<PlusIcon/>}
            label="Создать группу"
            onClick={() => setIsCreateOpen(true)}
          />
        </div>

        {isLoading && (
          <SkeletonGroup label="Загружаем группы…">
            <SkeletonRows bordered rows={MODAL_GROUP_SKELETON_ROWS} />
          </SkeletonGroup>
        )}
        {isError && !data && (
          <div className={styles.errorBox}>
            <p className={styles.state}>Не удалось загрузить группы</p>
            <Button type="secondary" size="S" label="Повторить" onClick={() => refetch()}/>
          </div>
        )}
        {!isLoading && !isError && (data?.items.length ?? 0) === 0 && (
          <p className={styles.state}>{debouncedSearch ? 'Ничего не найдено' : 'В проекте пока нет групп'}</p>
        )}
        {data && data.items.length > 0 && (
          <ul className={styles.list} data-stale={isPlaceholderData || undefined}>
            {data.items.map((group) => (
              <li key={group.id} className={styles.row}>
                <span>{group.name}</span>
                <button
                  type="button"
                  className={styles.deleteButton}
                  aria-label={`Удалить группу «${group.name}»`}
                  onClick={() => setDeleteTarget(group)}
                >
                  <CloseIcon/>
                </button>
              </li>
            ))}
          </ul>
        )}
        {data && data.totalElements > PAGE_SIZE && (
          <Pagination
            page={page}
            size={PAGE_SIZE}
            total={data.totalElements}
            onChange={setPage}
            disabled={isPlaceholderData}
          />
        )}
      </Modal.Body>
      <Modal.Footer>
        <div className={styles.footerActions}>
          <Button type="secondary" size="M" label="Закрыть" onClick={onClose}/>
        </div>
      </Modal.Footer>

      {isCreateOpen && (
        <CreateGroupModal
          projectId={projectId}
          onClose={() => setIsCreateOpen(false)}
        />
      )}
      {deleteTarget && (
        <DeleteGroupModal
          projectId={projectId}
          group={deleteTarget}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </Modal>
  )
}
