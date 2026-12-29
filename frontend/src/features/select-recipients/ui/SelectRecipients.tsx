import styles from './SelectRecipients.module.css'
import {type Dispatch, useState} from "react";
import type {RecipientSelection, SelectionAction} from "@/entities/recipients";
import {NavMenuButtons} from "@/shared/ui/nav-menu";
import {useRecipientNames} from "../model/useRecipientNames";
import {DepartmentsTab} from "./DepartmentsTab";
import {GroupsTab} from "./GroupsTab";
import {EmployeesTab} from "./EmployeesTab";
import {SelectedChips} from "./SelectedChips";
import {CitySelect} from "./CitySelect";
import {GenderSelect} from "./GenderSelect";
import {EmployeeEmailsTab} from "./EmployeeEmailsTab";

interface SelectRecipientsProps {
  projectId: number
  selection: RecipientSelection
  dispatch: Dispatch<SelectionAction>
}

export const SelectRecipients = ({projectId, selection, dispatch}: SelectRecipientsProps) => {
  const [source, setSource] = useState('Подразделения')
  // живёт здесь, а не во вкладках: вкладки размонтируются при переключении, а имена нужны чипам всегда
  const names = useRecipientNames()

  const sources = [
    {name: 'Подразделения', count: selection.departmentIds.length},
    {name: 'Группы', count: selection.groupIds.length},
    {name: 'Сотрудники', count: selection.employeeIds.length},
    {name: 'По email', count: selection.employeeEmails.length},
  ]

  return (
    <div className={styles.main}>
      <div className={styles.sources}>
        <NavMenuButtons
          state={source}
          setState={setSource}
          options={sources}
        />
      </div>

      <div className={styles.filtersRow}>
        <CitySelect
          projectId={projectId}
          value={selection.filters.city}
          onChange={(value) => dispatch({type: 'setCity', value})}
        />
        <GenderSelect
          value={selection.filters.gender}
          onChange={(value) => dispatch({type: 'setGender', value})}
        />
      </div>

      {source === 'Подразделения' && <DepartmentsTab projectId={projectId} selection={selection} dispatch={dispatch}/>}
      {
        source === 'Группы' &&
        <GroupsTab projectId={projectId} selection={selection} dispatch={dispatch} onItemsLoaded={names.rememberGroups}/>
      }
      {
        source === 'Сотрудники' &&
        <EmployeesTab projectId={projectId} selection={selection} dispatch={dispatch} onItemsLoaded={names.rememberEmployees}/>
      }
      {
        source === 'По email' &&
        <EmployeeEmailsTab selection={selection} dispatch={dispatch}/>
      }

      <SelectedChips
        projectId={projectId}
        selection={selection}
        dispatch={dispatch}
        groupNames={names.groups}
        employeeNames={names.employees}
      />
    </div>
  )
}
