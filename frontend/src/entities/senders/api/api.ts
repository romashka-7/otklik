import {api} from "@/shared/api";
import type {CreateSenderRequest, Sender} from "@/entities/senders/model/types.ts";
import {ENDPOINTS} from "@/shared/config";

export const sendersApi = {
  async getSenders (projectId: number)  {
    const { data } = await api.get<Sender[]>(ENDPOINTS.SENDERS(projectId))
    return data
  },

  async createSender(projectId: number, payload: CreateSenderRequest) {
    const { data } = await api.post<Sender>(ENDPOINTS.SENDERS(projectId), payload)
    return data
  },
}