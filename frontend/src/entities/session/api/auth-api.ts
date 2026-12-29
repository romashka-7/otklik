import {api} from "@/shared/api";
import {ENDPOINTS} from "@/shared/config";
import type {LoginRequest, LoginResponse, User} from "@/entities/session/api/types.ts";

export const authApi = {

  async login(payload : LoginRequest) {
    const { data } = await api.post<LoginResponse>(ENDPOINTS.AUTH_LOGIN, payload)
    return data
  },

  async me() {
    const { data } = await api.get<User>(ENDPOINTS.AUTH_ME)
    return data
  },

  async logout() {
    const { data } = await api.post<void>(ENDPOINTS.AUTH_LOGOUT)
    return data
  }
}