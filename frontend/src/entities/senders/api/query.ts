import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import type {CreateSenderRequest} from "@/entities/senders/model/types.ts";
import {sendersApi} from "@/entities/senders/api/api.ts";
import {sendersKeys} from "@/entities/senders/api/queryKeys.ts";

export const useSenders = (projectId: number) => {
  return useQuery({
    queryFn: () => sendersApi.getSenders(projectId),
    queryKey: sendersKeys.byProject(projectId),
    enabled: Number.isFinite(projectId)
  })
}

export const useCreateSender = (projectId: number) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreateSenderRequest) => sendersApi.createSender(projectId, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sendersKeys.byProject(projectId) }),
  })
}