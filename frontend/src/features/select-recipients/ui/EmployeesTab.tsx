import tabStyles from './Tabs.module.css'
import clsx from "clsx";
import {type Dispatch, useMemo, useState} from "react";
import {
  type Department,
  type Employee,
  EmployeeList,
  type RecipientSelection,
  type SelectionAction,
  useDepartments,
} from "@/entities/recipients";
import {SearchField} from "@/shared/ui/fields/search-field";
import {Select} from "@/shared/ui/fields/select";
import {useDebouncedValue} from "@/shared/lib/use-debounce";
import {usePageFor} from "../model/usePageFor";

interface EmployeesTabProps {
  projectId: number
  selection: RecipientSelection
  dispatch: Dispatch<SelectionAction>
  onItemsLoaded: (items: Employee[]) => void
}

const ALL_DEPARTMENTS = ''
// обычные пробелы внутри <option> схлопываются, неразрывные — нет
const INDENT = ' '.repeat(4)

// Дерево в плоский список для <select>: родитель, следом его дети с отступом
const toOptions = (list: Department[]) => {
  const byParent = new Map<number | null, Department[]>()
  for (const d of list) byParent.set(d.parentId, [...(byParent.get(d.parentId) ?? []), d])

  const result: {value: string; label: string}[] = []
  const walk = (parentId: number | null, depth: number) => {
    for (const d of byParent.get(parentId) ?? []) {
      result.push({value: String(d.id), label: INDENT.repeat(depth) + d.name})
      walk(d.id, depth + 1)
    }
  }
  walk(null, 0)
  return result
}

export const EmployeesTab = ({projectId, selection, dispatch, onItemsLoaded}: EmployeesTabProps) => {
  const [search, setSearch] = useState('')
  const [departmentId, setDepartmentId] = useState(ALL_DEPARTMENTS)
  const debouncedSearch = useDebouncedValue(search).trim()

  const {data: departments = []} = useDepartments(projectId)
  const departmentOptions = useMemo(
    () => [{value: ALL_DEPARTMENTS, label: 'Отдел: все'}, ...toOptions(departments)],
    [departments],
  )

  const {city, gender} = selection.filters
  const filters = useMemo(() => ({
    q: debouncedSearch || undefined,
    departmentId: departmentId ? Number(departmentId) : undefined,
    includeChildDepartments: departmentId ? true : undefined,
    city: city ?? undefined,
    gender: gender ?? undefined,
  }), [debouncedSearch, departmentId, city, gender])

  const [page, setPage] = usePageFor(JSON.stringify(filters))

  return (
    <div className={tabStyles.tab}>
      <div className={tabStyles.head}>
        <div className={clsx(tabStyles.filters, tabStyles.filtersWide)}>
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Поиск по ФИО или email"
          />
          <Select
            aria-label="Отдел"
            options={departmentOptions}
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
          />
        </div>
      </div>

      <EmployeeList
        projectId={projectId}
        filters={filters}
        page={page}
        onPageChange={setPage}
        selectedIds={selection.employeeIds}
        onToggle={(id) => dispatch({type: 'toggle', key: 'employeeIds', id})}
        onItemsLoaded={onItemsLoaded}
      />
    </div>
  )
}
