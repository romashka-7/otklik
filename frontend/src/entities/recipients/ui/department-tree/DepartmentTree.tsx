import styles from './DepartmentTree.module.css'
import {useMemo, useState} from "react";
import clsx from "clsx";
import {Checkbox} from "@/shared/ui/fields/checkbox";
import {Button} from "@/shared/ui/buttons/blue-button";
import {ChevronRightIcon} from "@/shared/assets/icons";
import {SkeletonGroup, SkeletonRows, type SkeletonRowConfig} from "@/shared/ui/skeleton";
import type {Department} from "../../model/types";
import {useDepartments} from "../../api/query";

const DEPARTMENT_SKELETON_ROWS: readonly SkeletonRowConfig[] = [
  {primaryWidth: '54%', leadingBox: true, indent: 0},
  {primaryWidth: '48%', leadingBox: true, indent: 1},
  {primaryWidth: '42%', leadingBox: true, indent: 1},
  {primaryWidth: '46%', leadingBox: true, indent: 2},
  {primaryWidth: '62%', leadingBox: true, indent: 0},
  {primaryWidth: '50%', leadingBox: true, indent: 1},
]

const groupByParent = (list: Department[]) => {
  const result: Record<string, Department[]> = {}
  for (const dep of list) {
    const key = String(dep.parentId)
    if (!result[key]) result[key] = []
    result[key].push(dep)
  }
  return result
}

const collectAncestors = (ids: Iterable<number>, byId: Map<number, Department>) => {
  const result = new Set<number>()
  for (const id of ids) {
    let parentId = byId.get(id)?.parentId ?? null
    while (parentId !== null && !result.has(parentId)) {
      result.add(parentId)
      parentId = byId.get(parentId)?.parentId ?? null
    }
  }
  return result
}

const collectVisible = (query: string, list: Department[], byId: Map<number, Department>) => {
  const q = query.trim().toLowerCase()
  if (!q) return null
  const matched = list.filter(d => d.name.toLowerCase().includes(q)).map(d => d.id)
  const result = collectAncestors(matched, byId)
  matched.forEach(id => result.add(id))
  return result
}

interface NodeProp {
  dep: Department
  byParent: Record<string, Department[]>
  depth: number
  selected: Set<number>
  hasSelectedInside: Set<number>
  expanded: Set<number>
  visible: Set<number> | null
  includeChildren: boolean
  parentChecked: boolean
  onToggle: (id: number) => void
  onToggleExpanded: (id: number) => void
}

const Node = (props: NodeProp) => {
  const {dep, byParent, depth, selected, hasSelectedInside, expanded, visible, includeChildren, parentChecked, onToggle, onToggleExpanded} = props

  if (visible && !visible.has(dep.id)) return null

  const children = byParent[String(dep.id)] ?? []
  const hasChildren = children.length > 0
  // во время поиска показываем найденное раскрытым, иначе — по клику на стрелку
  const isOpen = hasChildren && (visible ? true : expanded.has(dep.id))

  const isSelected = selected.has(dep.id)
  const isImplicit = parentChecked && includeChildren      // выбран вместе с родителем
  const isChecked = isSelected || isImplicit
  const isPartial = !isChecked && hasSelectedInside.has(dep.id)

  return (
    <>
      <div className={styles.row} style={{paddingLeft: 16 + depth * 28}}>
        {
          hasChildren
            ? <button
                type="button"
                className={styles.toggle}
                aria-label={isOpen ? 'Свернуть' : 'Развернуть'}
                aria-expanded={isOpen}
                disabled={!!visible}
                onClick={() => onToggleExpanded(dep.id)}
              >
                <ChevronRightIcon className={clsx(styles.chevron, isOpen && styles.open)}/>
              </button>
            : <span className={styles.toggle}/>
        }
        <Checkbox
          checked={isChecked}
          indeterminate={isPartial}
          disabled={isImplicit}
          onChange={() => onToggle(dep.id)}
        >
          {dep.name}
        </Checkbox>
      </div>
      {
        isOpen && children.map(child => (
          <Node
            {...props}
            key={child.id}
            dep={child}
            depth={depth + 1}
            parentChecked={isChecked}
          />
        ))
      }
    </>
  )
}

interface DepartmentTreeProps {
  projectId: number
  selectedIds: number[]
  includeChildren: boolean
  onToggle: (id: number) => void
  search?: string
}

export const DepartmentTree = ({projectId, selectedIds, includeChildren, onToggle, search = ''}: DepartmentTreeProps) => {
  const {data = [], isLoading, isError, refetch} = useDepartments(projectId)

  const byParent = useMemo(() => groupByParent(data), [data])
  const byId = useMemo(() => new Map(data.map(d => [d.id, d])), [data])
  const selected = useMemo(() => new Set(selectedIds), [selectedIds])
  const hasSelectedInside = useMemo(() => collectAncestors(selectedIds, byId), [selectedIds, byId])
  const visible = useMemo(() => collectVisible(search, data, byId), [search, data, byId])

  const [userExpanded, setUserExpanded] = useState<Set<number> | null>(null)
  const expanded = userExpanded ?? hasSelectedInside

  const toggleExpanded = (id: number) => {
    const next = new Set(expanded)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setUserExpanded(next)
  }

  if (isLoading) return (
    <SkeletonGroup label="Загружаем подразделения…">
      <SkeletonRows bordered rows={DEPARTMENT_SKELETON_ROWS} />
    </SkeletonGroup>
  )

  if (isError) return (
    <div className={styles.state}>
      <p>Не удалось загрузить подразделения</p>
      <Button type="secondary" size="S" label="Повторить" onClick={() => refetch()}/>
    </div>
  )

  if (data.length === 0) return <p className={styles.state}>Проекту не доступно ни одного подразделения</p>

  if (visible?.size === 0) return <p className={styles.state}>Ничего не найдено</p>

  const roots = byParent['null'] ?? []
  return (
    <div className={styles.tree}>
      {
        roots.map(dep =>
          <Node
            key={dep.id}
            dep={dep}
            byParent={byParent}
            depth={0}
            selected={selected}
            hasSelectedInside={hasSelectedInside}
            expanded={expanded}
            visible={visible}
            includeChildren={includeChildren}
            parentChecked={false}
            onToggle={onToggle}
            onToggleExpanded={toggleExpanded}
          />
        )
      }
    </div>
  )
}
