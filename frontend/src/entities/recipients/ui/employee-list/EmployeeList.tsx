import styles from './EmployeeList.module.css'
import {useEffect, useMemo} from "react";
import {Checkbox} from "@/shared/ui/fields/checkbox";
import {Button} from "@/shared/ui/buttons/blue-button";
import {Pagination} from "@/shared/ui/pagination";
import {SkeletonGroup, SkeletonRows, type SkeletonRowConfig} from "@/shared/ui/skeleton";
import type {Employee, EmployeeFilters} from "../../model/types";
import {PAGE_SIZE, useEmployees} from "../../api/query";

const EMPLOYEE_SKELETON_ROWS: readonly SkeletonRowConfig[] = [
  {primaryWidth: '56%', secondaryWidth: '44%', trailingWidth: '72px', leadingBox: true},
  {primaryWidth: '64%', secondaryWidth: '50%', trailingWidth: '84px', leadingBox: true},
  {primaryWidth: '48%', secondaryWidth: '38%', trailingWidth: '68px', leadingBox: true},
  {primaryWidth: '60%', secondaryWidth: '46%', trailingWidth: '76px', leadingBox: true},
  {primaryWidth: '52%', secondaryWidth: '42%', trailingWidth: '72px', leadingBox: true},
  {primaryWidth: '58%', secondaryWidth: '48%', trailingWidth: '80px', leadingBox: true},
]

interface EmployeeListProps {
  projectId: number
  /** Фильтры запроса; q уже с задержкой */
  filters: EmployeeFilters
  page: number
  onPageChange: (page: number) => void
  selectedIds: number[]
  onToggle: (id: number) => void
  /** Сообщает загруженных сотрудников — чтобы чипы «Выбрано» знали их имена */
  onItemsLoaded?: (items: Employee[]) => void
}

export const EmployeeList = ({projectId, filters, page, onPageChange, selectedIds, onToggle, onItemsLoaded}: EmployeeListProps) => {
  const {data, isLoading, isError, refetch, isPlaceholderData} = useEmployees(projectId, filters, page)

  const selected = useMemo(() => new Set(selectedIds), [selectedIds])

  useEffect(() => {
    if (data) onItemsLoaded?.(data.items)
  }, [data, onItemsLoaded])

  if (isLoading) return (
    <SkeletonGroup label="Загружаем сотрудников…">
      <SkeletonRows bordered rows={EMPLOYEE_SKELETON_ROWS} />
    </SkeletonGroup>
  )

  if (isError && !data) return (
    <div className={styles.state}>
      <p>Не удалось загрузить сотрудников</p>
      <Button type="secondary" size="S" label="Повторить" onClick={() => refetch()}/>
    </div>
  )

  const isFiltered = Boolean(filters.q || filters.departmentId || filters.city)
  if (!data || data.items.length === 0) return (
    <p className={styles.state}>
      {isFiltered ? 'Никого не нашли — попробуйте изменить фильтры' : 'В проекте нет доступных сотрудников'}
    </p>
  )

  return (
    <div className={styles.main}>
      <ul className={styles.list} aria-busy={isPlaceholderData} data-stale={isPlaceholderData || undefined}>
        {
          data.items.map(employee => (
            <li key={employee.id} className={styles.row}>
              <Checkbox checked={selected.has(employee.id)} onChange={() => onToggle(employee.id)}>
                <span className={styles.name}>{employee.fullName}</span>
                <span className={styles.email}>{employee.email}</span>
              </Checkbox>
              {employee.city && <span className={styles.city}>{employee.city}</span>}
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
