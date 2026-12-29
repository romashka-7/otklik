import {HttpResponse} from 'msw'
import {API_BASE_URL} from '@/shared/config'
import type {PageResponse} from './types.ts'

// Только для MSW-моков. Не реэкспортируется из index.ts, чтобы msw не попал в прод-бандл

export const MOCK_TOKEN = 'mock-access-token'

export const mockUrl = (path: string) => `${API_BASE_URL}${path}`

export const mockError = (status: number, code: string, message: string) =>
  HttpResponse.json({code, message}, {status})

/** Возвращает ответ 401, если запрос без мок-токена, иначе null */
export const requireAuth = (request: Request) => {
  if (request.headers.get('Authorization') !== `Bearer ${MOCK_TOKEN}`) {
    return mockError(401, 'UNAUTHORIZED', 'Необходимо войти в систему')
  }
  return null
}

/** Режет массив по ?page=&size= так же, как бэкенд (page с 0, size по умолчанию 20) */
export const paginate = <T>(items: T[], request: Request): PageResponse<T> => {
  const params = new URL(request.url).searchParams
  const page = Math.max(Number(params.get('page') ?? 0) || 0, 0)
  const size = Math.max(Number(params.get('size') ?? 20) || 20, 1)

  return {
    items: items.slice(page * size, page * size + size),
    page,
    size,
    totalElements: items.length,
  }
}

export const nowIso = () => new Date().toISOString()
