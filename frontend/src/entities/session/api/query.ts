import {useAuthStore} from "@/entities/session/model/auth-store.ts";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {authApi} from "@/entities/session/api/auth-api.ts";
import {sessionKeys} from "@/entities/session/api/queryKeys.ts";
import {queryClient} from "@/shared/api";

export const useMe = (enabled: boolean) => {
  return useQuery({
    queryKey: sessionKeys.me(),
    queryFn: authApi.me,
    enabled,
    staleTime: Infinity
  })
}

export const useLogin = () => {
  const setSession = useAuthStore((state) => state.setSession);

  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      setSession(data)
      queryClient.setQueryData(sessionKeys.me(), data.user)
    },
  })
}

export const useLogout = () => {
  const clearSession = useAuthStore((state) => state.clearSession);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      clearSession()
      queryClient.clear()
    }
  })
}