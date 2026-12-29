import styles from './SelectedChips.module.css'
import type {Dispatch} from "react";
import {type RecipientSelection, type SelectionAction, useDepartments} from "@/entities/recipients";
import {Chip, ChipList} from "@/shared/ui/chip";

interface SelectedChipsProps {
  projectId: number
  selection: RecipientSelection
  dispatch: Dispatch<SelectionAction>
  groupNames: Record<number, string>
  employeeNames: Record<number, string>
}

export const SelectedChips = ({projectId, selection, dispatch, groupNames, employeeNames}: SelectedChipsProps) => {
  const {data: departments = []} = useDepartments(projectId)
  const depNames = new Map(departments.map(d => [d.id, d.name]))

  const {departmentIds, groupIds, employeeIds, employeeEmails} = selection
  const isEmpty = !departmentIds.length && !groupIds.length && !employeeIds.length && !employeeEmails.length
  if (isEmpty) return null

  return (
    <section className={styles.main} aria-label="Выбрано">
      <h3 className={styles.title}>Выбрано</h3>
      <ChipList maxRows={2}>
        {
          departmentIds.map(id => (
            <Chip
              key={`d${id}`}
              label={depNames.get(id) ?? `Подразделение #${id}`}
              onRemove={() => dispatch({type: 'toggle', key: 'departmentIds', id})}
            />
          ))
        }
        {
          groupIds.map(id => (
            <Chip
              key={`g${id}`}
              label={`Группа: ${groupNames[id] ?? `#${id}`}`}
              onRemove={() => dispatch({type: 'toggle', key: 'groupIds', id})}
            />
          ))
        }
        {
          employeeIds.map(id => (
            <Chip
              key={`e${id}`}
              label={employeeNames[id] ?? `Сотрудник #${id}`}
              onRemove={() => dispatch({type: 'toggle', key: 'employeeIds', id})}
            />
          ))
        }
        {
          employeeEmails.map(email => (
            <Chip
              key={`m-${email}`}
              label={`Email: ${email}`}
              onRemove={() => dispatch({type: 'removeEmployeeEmail', email})}
            />
          ))
        }
      </ChipList>
    </section>
  )
}
