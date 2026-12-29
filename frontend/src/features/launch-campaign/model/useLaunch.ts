import {useRef} from 'react'
import {useQueryClient} from '@tanstack/react-query'
import {ApiError} from '@/shared/api'
import {uuid} from '@/shared/lib/uuid'
import {campaignsKeys} from '@/entities/campaigns'
import {type ScheduleRequest, useScheduleCampaign, useSendCampaign} from '@/entities/dispatch'
import {getLaunchErrorMessage} from '../lib/launchProblems'


export const useLaunch = (campaignId: number, previewId: string | undefined) => {
  const queryClient = useQueryClient()
  const send = useSendCampaign(campaignId)
  const schedule = useScheduleCampaign(campaignId)
  const intent = useRef<{key: string, previewId: string | undefined, scheduleKey: string | undefined} | null>(null)
  const inFlight = useRef(false)

  const launch = (onLaunched: (dispatchId: string) => void, scheduleRequest?: ScheduleRequest) => {
    if (inFlight.current) return
    inFlight.current = true
    send.reset()
    schedule.reset()

    const scheduleKey = scheduleRequest ? JSON.stringify(scheduleRequest) : undefined
    if (!intent.current || intent.current.previewId !== previewId || intent.current.scheduleKey !== scheduleKey) {
      intent.current = {key: uuid(), previewId, scheduleKey}
    }

    const callbacks = {
      onSettled: () => {
        inFlight.current = false
      },
      onSuccess: (accepted: {dispatchId: string}) => {
        intent.current = null
        void queryClient.invalidateQueries({queryKey: campaignsKeys.all})
        onLaunched(accepted.dispatchId)
      },
      onError: (error: unknown) => {
        if (error instanceof ApiError && error.status !== undefined && error.status < 500) intent.current = null
      },
    }

    if (scheduleRequest) {
      schedule.mutate({idempotencyKey: intent.current.key, payload: scheduleRequest}, callbacks)
    } else {
      send.mutate(intent.current.key, callbacks)
    }
  }

  const resetErrors = () => {
    send.reset()
    schedule.reset()
  }

  const rawError = schedule.error ?? send.error

  return {
    launch,
    resetErrors,
    isPending: send.isPending || schedule.isPending,
    error: rawError ? getLaunchErrorMessage(rawError) : undefined,
  }
}
