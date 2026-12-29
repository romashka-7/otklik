import type {RecipientGender, RecipientSelection, SelectionAction} from "./types.ts";

export const EMPTY_SELECTION: RecipientSelection = {
  employeeIds: [],
  departmentIds: [],
  groupIds: [],

  includeChildDepartments: true,

  filters: { city: null, gender: null },

  employeeEmails: [],
}

const normalizeEmails = (emails?: string[]) => {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of emails ?? []) {
    const email = raw.trim().toLowerCase()
    if (!email || seen.has(email)) continue
    seen.add(email)
    result.push(email)
  }
  return result
}

export const normalizeSelection = (
  raw?: Partial<RecipientSelection> & { filters?: { city?: string | null; gender?: RecipientGender | null } },
): RecipientSelection => ({
  employeeIds: raw?.employeeIds ?? [],
  departmentIds: raw?.departmentIds ?? [],
  groupIds: raw?.groupIds ?? [],
  includeChildDepartments: raw?.includeChildDepartments ?? true,
  filters: {
    city: raw?.filters?.city ?? null,
    gender: raw?.filters?.gender ?? null,
  },
  employeeEmails: normalizeEmails(raw?.employeeEmails),
})

export const selectionReducer = (state: RecipientSelection, action: SelectionAction): RecipientSelection => {
  switch (action.type) {

    case "toggle": {
      const list = state[action.key]
      return {
        ...state,
        [action.key]: list.includes(action.id)
          ? list.filter(x => x !== action.id)
          : [...list, action.id]
      }
    }

    case "setMany": {
      const set = new Set(state[action.key])
      action.ids.forEach(id => (action.checked ? set.add(id) : set.delete(id)))
      return {
        ...state,
        [action.key]: [...set]
      }
    }

    case 'setIncludeChildren':
      return {...state, includeChildDepartments: action.value}

    case 'setCity':
      return {...state, filters: {...state.filters, city: action.value}}

    case 'setGender':
      return {...state, filters: {...state.filters, gender: action.value}}

    case 'addEmployeeEmail': {
      const email = action.email.trim().toLowerCase()
      if (!email || state.employeeEmails.includes(email)) return state
      return {...state, employeeEmails: [...state.employeeEmails, email]}
    }

    case 'removeEmployeeEmail': {
      const target = action.email.trim().toLowerCase()
      return {...state, employeeEmails: state.employeeEmails.filter(e => e !== target)}
    }

    case "clear":
      return EMPTY_SELECTION

    case 'reset':
      return normalizeSelection(action.selection)

    default:
      return state
  }
}
