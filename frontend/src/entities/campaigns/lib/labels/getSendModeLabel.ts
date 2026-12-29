import type {SendMode} from "@/entities/campaigns/model/types";

const sendModeLabels: Record<SendMode, string> = {
  COMMON: 'Общая',
  INDIVIDUAL: 'Индивидуальная',
}

export const getSendModeLabel = (sendMode: SendMode): string => sendModeLabels[sendMode]
