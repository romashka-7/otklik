import styles from './DepartmentsTab.module.css'
import tabStyles from './Tabs.module.css'
import {type Dispatch, useState} from "react";
import {DepartmentTree, type RecipientSelection, type SelectionAction} from "@/entities/recipients";
import {Checkbox} from "@/shared/ui/fields/checkbox";
import {SearchField} from "@/shared/ui/fields/search-field";

interface DepartmentsTabProps {
  projectId: number
  selection: RecipientSelection
  dispatch: Dispatch<SelectionAction>
}

export const DepartmentsTab = ({projectId, selection, dispatch}: DepartmentsTabProps) => {
  const [search, setSearch] = useState('')

  return (
    <div className={tabStyles.tab}>
      <div className={tabStyles.filters}>
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Поиск подразделения"
        />
      </div>

      <DepartmentTree
        projectId={projectId}
        search={search}
        selectedIds={selection.departmentIds}
        includeChildren={selection.includeChildDepartments}
        onToggle={(id: number) => dispatch({type: 'toggle', key: 'departmentIds', id})}
      />

      <div className={styles.includeChildren}>
        <Checkbox
          checked={selection.includeChildDepartments}
          onChange={(value) => dispatch({type: 'setIncludeChildren', value})}
        >
          Включать дочерние подразделения
        </Checkbox>
        {selection.includeChildDepartments && (
          <p className={styles.hint}>В расчёт войдут сотрудники всех уровней вложенности</p>
        )}
      </div>
    </div>
  )
}
