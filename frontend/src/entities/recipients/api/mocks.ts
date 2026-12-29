import {delay, http, HttpResponse} from 'msw'
import {ENDPOINTS} from '@/shared/config'
import {mockError, mockUrl as url, paginate, requireAuth} from '@/shared/api/mock-utils.ts'
import type {
  CreateGroupRequest,
  Department,
  Employee,
  FilterOption,
  Group,
  PreviewAccepted,
  PreviewRejected,
  RecipientGender,
  RecipientSelection,
  RejectionCode,
} from '../model/types'
import {EMPTY_SELECTION, normalizeSelection} from '../model/selectionReducer'

const mockDepartments: Department[] = [
  {id: 10, name: 'Дирекция персонала', parentId: null},
  {id: 11, name: 'Отдел обучения', parentId: 10},
  {id: 12, name: 'Отдел подбора', parentId: 10},
  {id: 13, name: 'Онбординг', parentId: 11},
  {id: 20, name: 'Продажи', parentId: null},
  {id: 21, name: 'Продажи — Москва', parentId: 20},
  {id: 22, name: 'Продажи — Казань', parentId: 20},
]

// 26 групп — две страницы по 20
const mockGroups: Group[] = [
  'Сотрудники обучения', 'Руководители отделов', 'Новые сотрудники', 'Наставники', 'HR-бизнес-партнёры',
  'Продажи — B2B', 'Продажи — B2C', 'Аналитики', 'Разработчики', 'Тестировщики', 'Дизайнеры',
  'Служба поддержки', 'Бухгалтерия', 'Юристы', 'Закупки', 'Логистика', 'Склад — Казань', 'Склад — Москва',
  'Маркетинг', 'PR и коммуникации', 'Топ-менеджмент', 'Стажёры', 'Удалённые сотрудники',
  'Офис — Санкт-Петербург', 'Офис — Новосибирск', 'Амбассадоры бренда',
].map((name, i) => ({id: i + 1, name}))

let nextGroupId = mockGroups.length + 1
const customGroupMembers = new Map<number, {employeeIds: number[], groupIds: number[]}>()
const men = {
  last: ['Иванов', 'Сидоров', 'Смирнов', 'Волков', 'Орлов', 'Морозов'],
  first: ['Иван', 'Олег', 'Денис', 'Алексей', 'Дмитрий'],
  middle: ['Иванович', 'Петрович', 'Андреевич', 'Сергеевич'],
  latin: ['ivanov', 'sidorov', 'smirnov', 'volkov', 'orlov', 'morozov'],
}
const women = {
  last: ['Петрова', 'Кузнецова', 'Попова', 'Соколова', 'Орлова', 'Лебедева'],
  first: ['Анна', 'Мария', 'Елена', 'Ольга', 'Наталья'],
  middle: ['Сергеевна', 'Олеговна', 'Викторовна', 'Ивановна'],
  latin: ['petrova', 'kuznetsova', 'popova', 'sokolova', 'orlova', 'lebedeva'],
}
const depIds = [11, 12, 13, 21, 22, 10, 20, null]
const empCities = ['Москва', 'Москва', 'Казань', 'Санкт-Петербург', 'Новосибирск', null]

interface MockEmployee extends Employee {
  gender: RecipientGender | null
}

const mockEmployees: MockEmployee[] = Array.from({length: 57}, (_, i) => {
  const p = i % 2 === 0 ? men : women
  const n = Math.floor(i / 2)
  return {
    id: 100 + i,
    fullName: `${p.last[n % 6]} ${p.first[n % 5]} ${p.middle[n % 4]}`,
    email: `${p.latin[n % 6]}${n > 5 ? n : ''}@company.example`,
    departmentId: depIds[i % depIds.length],
    city: empCities[i % empCities.length],
    gender: i % 7 === 0 ? null : (i % 2 === 0 ? 'M' : 'F'),
  }
})

// id отдела и всех вложенных в него
const withDescendants = (rootId: number) => {
  const result = new Set([rootId])
  let added = true
  while (added) {
    added = false
    for (const d of mockDepartments) {
      if (d.parentId !== null && result.has(d.parentId) && !result.has(d.id)) {
        result.add(d.id)
        added = true
      }
    }
  }
  return result
}

const mockCities: FilterOption[] = ['Казань', 'Москва', 'Новосибирск', 'Санкт-Петербург']
  .map(city => ({value: city, label: city}))

// Сохранённый выбор адресатов по кампаниям; живёт до перезагрузки страницы
const savedSelections = new Map<number, RecipientSelection>()

export const getSavedSelection = (campaignId: number) => savedSelections.get(campaignId) ?? EMPTY_SELECTION

// ---------- Расчёт состава (для моков preview и send в app/mocks/launch.ts) ----------

// Сотрудники, которых нет в списке выбора (уволены, без email, обезличены), но они числятся
// в подразделениях и группах — preview покажет их в «Исключены», как и настоящий бэкенд
const hiddenEmployees: {id: number, departmentId: number, city: string, code: RejectionCode}[] = [
  {id: 201, departmentId: 11, city: 'Москва', code: 'EMPLOYEE_DISMISSED'},
  {id: 202, departmentId: 12, city: 'Казань', code: 'EMPLOYEE_DISMISSED'},
  {id: 203, departmentId: 13, city: 'Москва', code: 'EMAIL_UNAVAILABLE'},
  {id: 204, departmentId: 21, city: 'Москва', code: 'EMPLOYEE_DISMISSED'},
  {id: 205, departmentId: 22, city: 'Казань', code: 'EMAIL_UNAVAILABLE'},
  {id: 206, departmentId: 10, city: 'Санкт-Петербург', code: 'EMPLOYEE_MASKED'},
  {id: 207, departmentId: 20, city: 'Новосибирск', code: 'EMPLOYEE_DISMISSED'},
]

const rejectionMessages: Record<RejectionCode, string> = {
  EMPLOYEE_NOT_AVAILABLE: 'Сотрудник недоступен',
  EMPLOYEE_DISMISSED: 'Сотрудник уволен',
  EMPLOYEE_MASKED: 'Данные сотрудника обезличены',
  FILTER_MISMATCH: 'Не подходит под фильтры',
  EMAIL_UNAVAILABLE: 'Нет допустимого email',
  DUPLICATE_EMAIL: 'Повторяющийся email',
  EMPLOYEE_EMAIL_UNAVAILABLE: 'Адрес недоступен для этого проекта',
}

// Детерминированное членство: каждый сотрудник в одной группе, в группе 1 ещё каждый пятый и пара скрытых
const groupMemberIds = (groupId: number, visited = new Set<number>()): number[] => {
  if (visited.has(groupId)) return []
  visited.add(groupId)
  const custom = customGroupMembers.get(groupId)
  if (custom) {
    const nested = custom.groupIds.flatMap(id => groupMemberIds(id, visited))
    return [...custom.employeeIds, ...nested]
  }
  return [
    ...mockEmployees.filter((_, i) => (i * 7) % mockGroups.length + 1 === groupId || (groupId === 1 && i % 5 === 0)).map(e => e.id),
    ...(groupId === 1 ? [201, 203] : groupId === 3 ? [205] : []),
  ]
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Resolved =
  | {error: 'INVALID_RECIPIENT_SELECTION' | 'INVALID_EMPLOYEE_EMAIL'}
  | {accepted: PreviewAccepted[], rejected: PreviewRejected[]}

/** Состав по правилам: источники объединяются через OR, дубли удаляются, затем фильтры города и пола */
export const resolveRecipients = (rawSelection: RecipientSelection): Resolved => {
  const selection = normalizeSelection(rawSelection)
  const candidates = new Set<number>()
  const rejected: PreviewRejected[] = []
  const reject = (employeeId: number, code: RejectionCode) =>
    rejected.push({employeeId, code, message: rejectionMessages[code]})

  for (const id of selection.employeeIds) {
    if (mockEmployees.some(e => e.id === id) || hiddenEmployees.some(h => h.id === id)) candidates.add(id)
    else reject(id, 'EMPLOYEE_NOT_AVAILABLE')   // явно переданный недоступный id — без ФИО и email
  }

  for (const rawEmail of selection.employeeEmails) {
    const email = rawEmail.trim().toLowerCase()
    if (!email || email.length > 255 || !EMAIL_RE.test(email)) {
      return {error: 'INVALID_EMPLOYEE_EMAIL'}
    }
    const found = mockEmployees.find(e => e.email.toLowerCase() === email)
    if (found) {
      candidates.add(found.id)
    } else {
      rejected.push({
        employeeId: null,
        email,
        recipientType: 'EMPLOYEE',
        code: 'EMPLOYEE_EMAIL_UNAVAILABLE',
        message: rejectionMessages.EMPLOYEE_EMAIL_UNAVAILABLE,
      })
    }
  }

  for (const depId of selection.departmentIds) {
    if (!mockDepartments.some(d => d.id === depId)) return {error: 'INVALID_RECIPIENT_SELECTION'}
    const deps = selection.includeChildDepartments ? withDescendants(depId) : new Set([depId])
    mockEmployees.filter(e => e.departmentId !== null && deps.has(e.departmentId)).forEach(e => candidates.add(e.id))
    hiddenEmployees.filter(h => deps.has(h.departmentId)).forEach(h => candidates.add(h.id))
  }

  for (const groupId of selection.groupIds) {
    if (!mockGroups.some(g => g.id === groupId)) return {error: 'INVALID_RECIPIENT_SELECTION'}
    groupMemberIds(groupId).forEach(id => candidates.add(id))
  }

  const city = selection.filters.city?.trim().toLowerCase()
  const gender = selection.filters.gender ?? null
  const accepted: PreviewAccepted[] = []
  for (const id of [...candidates].sort((a, b) => a - b)) {
    const hidden = hiddenEmployees.find(h => h.id === id)
    if (hidden) {
      reject(id, hidden.code)
      continue
    }
    const employee = mockEmployees.find(e => e.id === id)!
    if ((city && employee.city?.toLowerCase() !== city) || (gender && employee.gender !== gender)) {
      reject(id, 'FILTER_MISMATCH')
      continue
    }
    accepted.push({employeeId: id, fullName: employee.fullName, email: employee.email, recipientType: 'EMPLOYEE'})
  }

  return {
    accepted,
    rejected: rejected.sort((a, b) => (a.employeeId ?? Number.MAX_SAFE_INTEGER) - (b.employeeId ?? Number.MAX_SAFE_INTEGER)),
  }
}

export const recipientsHandlers = [
  http.get(url(ENDPOINTS.DEPARTMENTS(':projectId')), ({request}) =>
    requireAuth(request) ?? HttpResponse.json(mockDepartments),
  ),

  http.get(url(ENDPOINTS.GROUPS(':projectId')), async ({request}) => {
    await delay(400)   // чтобы было видно состояние загрузки
    const q = new URL(request.url).searchParams.get('q')?.trim().toLowerCase() ?? ''
    const items = q ? mockGroups.filter(g => g.name.toLowerCase().includes(q)) : mockGroups
    return requireAuth(request) ?? HttpResponse.json(paginate(items, request))
  }),

  http.post<{projectId: string}, CreateGroupRequest>(url(ENDPOINTS.GROUPS(':projectId')), async ({request}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const body = await request.json()
    const name = body.name?.trim()
    if (!name) {
      return mockError(400, 'VALIDATION_ERROR', 'Укажите название группы')
    }

    const employeeIds = body.employeeIds ?? []
    const groupIds = body.groupIds ?? []
    if (employeeIds.length === 0 && groupIds.length === 0) {
      return mockError(400, 'INVALID_GROUP_MEMBERS', 'Выберите хотя бы одного сотрудника или группу')
    }
    const invalidEmployee = employeeIds.some(id => !mockEmployees.some(e => e.id === id))
    const invalidGroup = groupIds.some(id => !mockGroups.some(g => g.id === id))
    if (invalidEmployee || invalidGroup) {
      return mockError(400, 'INVALID_GROUP_MEMBERS', 'Указаны недоступные сотрудники или группы')
    }

    const created: Group = {id: nextGroupId++, name}
    mockGroups.unshift(created)
    customGroupMembers.set(created.id, {employeeIds, groupIds})
    return HttpResponse.json(created, {status: 201})
  }),

  http.delete<{projectId: string, groupId: string}>(url(ENDPOINTS.GROUP(':projectId', ':groupId')), ({request, params}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const groupId = Number(params.groupId)
    const index = mockGroups.findIndex(g => g.id === groupId)
    if (index === -1) return mockError(404, 'GROUP_NOT_FOUND', 'Группа не найдена')

    mockGroups.splice(index, 1)
    customGroupMembers.delete(groupId)
    return new HttpResponse(null, {status: 204})
  }),

  http.get(url(ENDPOINTS.EMPLOYEES(':projectId')), async ({request}) => {
    await delay(400)
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const params = new URL(request.url).searchParams
    const q = params.get('q')?.trim().toLowerCase() ?? ''
    const departmentId = params.get('departmentId')
    const includeChildren = params.get('includeChildDepartments') === 'true'
    const city = params.get('city')?.toLowerCase()
    const gender = params.get('gender')

    if (includeChildren && !departmentId) {
      return mockError(400, 'INVALID_PARAMETER', 'includeChildDepartments требует departmentId')
    }
    const deps = departmentId
      ? (includeChildren ? withDescendants(Number(departmentId)) : new Set([Number(departmentId)]))
      : null

    const items = mockEmployees.filter(e =>
      (!q || e.fullName.toLowerCase().includes(q) || e.email.toLowerCase().includes(q)) &&
      (!deps || (e.departmentId !== null && deps.has(e.departmentId))) &&
      (!city || e.city?.toLowerCase() === city) &&
      (!gender || e.gender === gender),
    )
    return HttpResponse.json(paginate(items, request))
  }),

  http.get(url(ENDPOINTS.RECIPIENT_FILTER_OPTIONS(':projectId')), ({request}) => {
    const q = new URL(request.url).searchParams.get('q')?.trim().toLowerCase() ?? ''
    const items = q ? mockCities.filter(c => c.label.toLowerCase().includes(q)) : mockCities
    return requireAuth(request) ?? HttpResponse.json(paginate(items, request))
  }),

  http.get(url(ENDPOINTS.CAMPAIGN_RECIPIENTS(':campaignId')), ({request, params}) => {
    const id = Number(params.campaignId)
    return requireAuth(request) ?? HttpResponse.json({
      campaignId: id,
      selection: savedSelections.get(id) ?? EMPTY_SELECTION,
    })
  }),

  http.put(url(ENDPOINTS.CAMPAIGN_RECIPIENTS(':campaignId')), async ({request, params}) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized
    const id = Number(params.campaignId)
    const raw = await request.json() as Partial<RecipientSelection>
    const selection = normalizeSelection(raw)

    for (const email of selection.employeeEmails) {
      if (email.length > 255 || !EMAIL_RE.test(email)) {
        return mockError(400, 'INVALID_EMPLOYEE_EMAIL', `Некорректный формат email: ${email}`)
      }
      const available = mockEmployees.some(e => e.email.toLowerCase() === email)
      if (!available) {
        return mockError(403, 'EMPLOYEE_EMAIL_UNAVAILABLE', `Адрес недоступен для этого проекта: ${email}`)
      }
    }

    savedSelections.set(id, selection)
    return HttpResponse.json({campaignId: id, selection})
  }),
]
