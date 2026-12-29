import {queryClient, setUnauthorizedHandler} from "@/shared/api";
import {useAuthStore} from "@/entities/session/model/auth-store.ts";
import {type ReactNode, useEffect} from "react";
import {useMe} from "@/entities/session/api/query.ts";

setUnauthorizedHandler(() => {
  useAuthStore.getState().clearSession()
  queryClient.clear()
})

export const SessionProvider = ({children}: {children: ReactNode}) => {
  const status = useAuthStore((state) => state.status)
  const setUser = useAuthStore((state) => state.setUser)
  const clearSession = useAuthStore((state) => state.clearSession)

  const { data, isError } = useMe(status === 'idle')

  useEffect(() => {
    if( data ) setUser(data)
    if( isError ) clearSession()
  }, [data, isError, setUser, clearSession])

  return children
}
