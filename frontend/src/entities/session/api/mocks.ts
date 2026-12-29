import type {LoginRequest, LoginResponse, User} from "@/entities/session/api/types.ts";
import {ENDPOINTS} from "@/shared/config";
import {MOCK_TOKEN, mockUrl as url, requireAuth} from "@/shared/api/mock-utils.ts";
import {http, HttpResponse} from 'msw'

const MOCK_PASSWORD = 'admin'
const mockUser: User = { id: 1, login: 'admin', role: 'ADMIN' }

export const sessionsHandlers = [
  http.post<never, LoginRequest>(url(ENDPOINTS.AUTH_LOGIN), async ({ request }) => {
    const {login, password} = await request.json();

    if (login !== mockUser.login || password !== MOCK_PASSWORD) {
      return HttpResponse.json(
        { code: 'INVALID_CREDENTIALS', message: 'Неверный логин или пароль' },
        { status: 401 },
      )
    }

    return HttpResponse.json({
      accessToken: MOCK_TOKEN,
      tokenType: 'Bearer',
      expiresIn: 3600,
      user: mockUser,
    } satisfies LoginResponse)

  }),

  http.get(url(ENDPOINTS.AUTH_ME), ({ request }) => {
    return requireAuth(request) ?? HttpResponse.json(mockUser)
  }),

  http.post(url(ENDPOINTS.AUTH_LOGOUT), () => new HttpResponse(null, { status: 204 })),
]
