import type {RejectionCode} from '../model/types'

const labels: Record<RejectionCode, string> = {
  EMPLOYEE_NOT_AVAILABLE: 'Сотрудник недоступен проекту',
  EMPLOYEE_DISMISSED: 'Сотрудник уволен',
  EMPLOYEE_MASKED: 'Данные сотрудника обезличены',
  FILTER_MISMATCH: 'Не подходит под фильтры',
  EMAIL_UNAVAILABLE: 'Нет допустимого email',
  DUPLICATE_EMAIL: 'Такой email уже есть у другого адресата',
  EMPLOYEE_EMAIL_UNAVAILABLE: 'Адрес недоступен для этого проекта',
}

export const getRejectionLabel = (code: string, fallback?: string) =>
  labels[code as RejectionCode] ?? fallback ?? code
