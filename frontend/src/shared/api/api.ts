import axios from 'axios';
import {tokenStorage} from "@/shared/api";
import {ENDPOINTS} from "@/shared/config";

declare module 'axios' {
  interface AxiosRequestConfig {
    skipUnauthorized?: boolean
  }
}

type ErrorResponse = {
  code?: string;
  message?: string;
}

export class ApiError extends Error {
  readonly status?: number
  readonly code?: string

  constructor(
    message: string,
    status?: number,
    code?: string,
  ) {
    super(message);

    this.name = 'ApiError';
    this.status = status
    this.code = code
  }
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 10_000,
})

api.interceptors.request.use((config) => {
  const token = tokenStorage.get()

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config;
})

const errorMessages: Record<number, string> = {
  400: 'Проверь введённые данные',
  401: 'Необходимо войти в систему',
  403: 'Недостаточно прав',
  404: 'Данные не найдены',
  409: 'Действие недоступно в текущем состоянии',
  429: 'Слишком много запросов. Попробуй позже',
}

let onUnauthorized: (() => void) | null = null

export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler
}

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    if (!axios.isAxiosError<ErrorResponse>(error)) {
      return Promise.reject(error);
    }

    const status = error.response?.status

    const isLoginRequest = error.config?.url === ENDPOINTS.AUTH_LOGIN
    if (status === 401 && !isLoginRequest && !error.config?.skipUnauthorized) {
      onUnauthorized?.()
    }

    const message = !error.response
      ? error.code === 'ECONNABORTED'
        ? 'Сервер не ответил вовремя'
        : 'Не удалось связаться с сервером'
      : status !== undefined && status >= 500
        ? 'Ошибка сервера. Попробуй позже'
        : error.response.data?.message ||
        errorMessages[status ?? 0] ||
        'Не удалось выполнить запрос'

    return Promise.reject(
      new ApiError(message, status, error.response?.data?.code),
    )
  }
)