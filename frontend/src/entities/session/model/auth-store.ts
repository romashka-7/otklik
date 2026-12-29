import { create } from "zustand";
import type {LoginResponse, User} from "@/entities/session/api/types.ts";
import {tokenStorage} from "@/shared/api";

export type AuthStatus = 'idle' | 'authenticated' | 'unauthenticated'

export interface AuthStore {
  status: AuthStatus,
  user: User | null,
  setSession: (data: LoginResponse) => void,
  setUser: (data: User) => void,
  clearSession: () => void,
}

export const useAuthStore = create<AuthStore>((set) => ({
  status: tokenStorage.get() ? 'idle' : 'unauthenticated',
  user: null,
  setSession: ({accessToken, expiresIn, user}) => {
    tokenStorage.set(accessToken, expiresIn)
    set({
      status: 'authenticated',
      user
    })
  },
  setUser: (user) => set({
    user: user,
    status: 'authenticated'
  }),
  clearSession: () => {
    tokenStorage.clear()
    set({
      status: 'unauthenticated',
      user: null
    })
  }
}))