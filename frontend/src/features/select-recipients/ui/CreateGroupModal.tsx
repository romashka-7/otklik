import {useId, useState} from 'react'
import {
  PAGE_SIZE,
  type Group,
  useCreateGroup,
  useEmployees,
  useGroups,
} from '@/entities/recipients'
import {ApiError} from '@/shared/api'
import {useDebouncedValue} from '@/shared/lib/use-debounce'
import {ButtonsBlockDown} from '@/shared/ui/fields/buttons-block-down'
import {Checkbox} from '@/shared/ui/fields/checkbox'
import {InputLabel} from '@/shared/ui/fields/input-label'
import {Modal} from '@/shared/ui/modal'
import {Notification} from '@/shared/ui/notification'
import {Pagination} from '@/shared/ui/pagination'
import {SkeletonGroup, SkeletonRows, type SkeletonRowConfig} from '@/shared/ui/skeleton'
import styles from './CreateGroupModal.module.css'

const CREATE_GROUP_SKELETON_ROWS: readonly SkeletonRowConfig[] = [
  {primaryWidth: '74%', leadingBox: true},
  {primaryWidth: '62%', leadingBox: true},
  {primaryWidth: '84%', leadingBox: true},
  {primaryWidth: '68%', leadingBox: true},
]

interface CreateGroupModalProps {
  projectId: number
  onClose: () => void
  onCreated?: (group: Group) => void
}

export const CreateGroupModal = ({projectId, onClose, onCreated}: CreateGroupModalProps) => {
  const titleId = useId()
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<string>()
  const [membersError, setMembersError] = useState<string>()
  const [employeeSearch, setEmployeeSearch] = useState('')
  const [employeePage, setEmployeePage] = useState(0)
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<number[]>([])
  const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([])

  const q = useDebouncedValue(employeeSearch.trim())
  const employees = useEmployees(projectId, {q: q || undefined}, employeePage)
  const groups = useGroups(projectId, '', 0)
  const createGroup = useCreateGroup(projectId)

  const toggleId = (list: number[], setList: (next: number[]) => void, id: number) => {
    setMembersError(undefined)
    setList(list.includes(id) ? list.filter((item) => item !== id) : [...list, id])
  }

  const handleCreate = () => {
    if (createGroup.isPending) return

    const trimmedName = name.trim()
    if (!trimmedName) {
      setNameError('Введите название группы')
      return
    }
    if (selectedEmployeeIds.length === 0 && selectedGroupIds.length === 0) {
      setMembersError('Выберите хотя бы одного сотрудника или вложенную группу')
      return
    }

    createGroup.mutate(
      {
        name: trimmedName,
        employeeIds: selectedEmployeeIds,
        groupIds: selectedGroupIds,
      },
      {
        onSuccess: (group) => {
          onCreated?.(group)
          onClose()
        },
      },
    )
  }

  return (
    <Modal onClose={() => { if (!createGroup.isPending) onClose() }} labelledBy={titleId}>
      <Modal.Header
        title="Создать группу"
        titleId={titleId}
        description="Выберите сотрудников и при необходимости вложенные группы проекта."
      />
      <Modal.Body>
        <InputLabel
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setNameError(undefined)
          }}
          type="Input"
          label="Название группы"
          placeholder="Например, Команда обучения"
          error={nameError}
          disabled={createGroup.isPending}
          fullWidth
        />

        <InputLabel
          value={employeeSearch}
          onChange={(e) => {
            setEmployeeSearch(e.target.value)
            setEmployeePage(0)
          }}
          type="Input"
          inputType="search"
          label={`Сотрудники (выбрано: ${selectedEmployeeIds.length})`}
          placeholder="Поиск по ФИО или email"
          disabled={createGroup.isPending}
          fullWidth
        />

        <div className={styles.checklist}>
          {employees.isLoading && (
            <SkeletonGroup label="Загружаем сотрудников…">
              <SkeletonRows compact rows={CREATE_GROUP_SKELETON_ROWS} />
            </SkeletonGroup>
          )}
          {!employees.isLoading && (employees.data?.items.length ?? 0) === 0 && (
            <span className={styles.emptyText}>Сотрудники не найдены</span>
          )}
          {employees.data?.items.map((employee) => (
            <Checkbox
              key={employee.id}
              checked={selectedEmployeeIds.includes(employee.id)}
              onChange={() => toggleId(selectedEmployeeIds, setSelectedEmployeeIds, employee.id)}
            >
              {employee.fullName} ({employee.email})
            </Checkbox>
          ))}
        </div>
        {(employees.data?.totalElements ?? 0) > PAGE_SIZE && (
          <Pagination
            page={employeePage}
            size={PAGE_SIZE}
            total={employees.data!.totalElements}
            onChange={setEmployeePage}
            disabled={createGroup.isPending}
          />
        )}

        {(groups.data?.items.length ?? 0) > 0 && (
          <div className={styles.section}>
            <span className={styles.sectionLabel}>Вложенные группы (выбрано: {selectedGroupIds.length})</span>
            <div className={`${styles.checklist} ${styles.nestedChecklist}`}>
              {groups.data!.items.map((group) => (
                <Checkbox
                  key={group.id}
                  checked={selectedGroupIds.includes(group.id)}
                  onChange={() => toggleId(selectedGroupIds, setSelectedGroupIds, group.id)}
                >
                  {group.name}
                </Checkbox>
              ))}
            </div>
          </div>
        )}

        {membersError && <Notification type="alert" text={membersError} fullWidth/>}
        {createGroup.isError && (
          <Notification
            type="alert"
            text={createGroup.error instanceof ApiError ? createGroup.error.message : 'Не удалось создать группу'}
            fullWidth
          />
        )}
      </Modal.Body>
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={createGroup.isPending ? 'Создаём…' : 'Создать'}
          onAccept={handleCreate}
          cancelTitle="Отмена"
          onCancel={() => { if (!createGroup.isPending) onClose() }}
          disabled={createGroup.isPending}
        />
      </Modal.Footer>
    </Modal>
  )
}
