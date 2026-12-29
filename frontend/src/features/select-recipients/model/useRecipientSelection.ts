import {
  EMPTY_SELECTION,
  type RecipientSelection,
  selectionReducer,
  useRecipients,
  useSaveRecipients,
} from "@/entities/recipients";
import {ApiError} from "@/shared/api";
import {useEffect, useReducer, useRef} from "react";

const sameIds = (a: number[], b: number[]) => {
  if (a.length !== b.length) return false
  const set = new Set(a)
  return b.every(id => set.has(id))
}

const sameEmails = (a: string[] = [], b: string[] = []) => {
  if (a.length !== b.length) return false
  const set = new Set(a.map(e => e.trim().toLowerCase()))
  return b.every(e => set.has(e.trim().toLowerCase()))
}

export const sameSelection = (a: RecipientSelection, b: RecipientSelection) =>
  sameIds(a.departmentIds, b.departmentIds) &&
  sameIds(a.groupIds, b.groupIds) &&
  sameIds(a.employeeIds, b.employeeIds) &&
  sameEmails(a.employeeEmails, b.employeeEmails) &&
  a.includeChildDepartments === b.includeChildDepartments &&
  a.filters.city === b.filters.city &&
  (a.filters.gender ?? null) === (b.filters.gender ?? null)

// считаем только источники адресатов
export const countSelected = (s: RecipientSelection) =>
  s.departmentIds.length + s.groupIds.length + s.employeeIds.length + (s.employeeEmails?.length ?? 0)

export const getSaveRecipientsErrorMessage = (error: unknown) => {
  if (!(error instanceof ApiError)) return 'Не удалось сохранить'
  switch (error.code) {
    case 'INVALID_EMPLOYEE_EMAIL':
      return 'Некорректный формат email среди введённых адресов'
    case 'EMPLOYEE_EMAIL_UNAVAILABLE':
      return 'Один или несколько введённых email недоступны для этого проекта'
    default:
      return error.message
  }
}

export const useRecipientSelection = (campaignId: number) => {
  const saved = useRecipients(campaignId)
  const save = useSaveRecipients(campaignId)
  const [selection, dispatch] = useReducer(selectionReducer, EMPTY_SELECTION)

  const initialized = useRef(false)

  useEffect(() => {
    if (saved.data && !initialized.current) {
      dispatch({
        type: 'reset',
        selection: saved.data.selection
      })
      initialized.current = true
    }
  }, [saved.data]);

  const isDirty = saved.data ? !sameSelection(selection, saved.data.selection) : false
  const hadSavedEmails = Boolean(saved.data?.selection.employeeEmails.length)

  return {
    selection,
    dispatch,
    isLoading: saved.isLoading,
    isError: saved.isError,
    refetch: saved.refetch,
    isDirty,
    save: () => save.mutate({selection, includeEmptyEmails: hadSavedEmails}),
    saveAsync: () => save.mutateAsync({selection, includeEmptyEmails: hadSavedEmails}),
    isSaving: save.isPending,
    saveError: save.error,
    saveErrorMessage: save.error ? getSaveRecipientsErrorMessage(save.error) : undefined,
  }
}
