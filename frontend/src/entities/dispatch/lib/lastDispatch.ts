import {useMemo, useSyncExternalStore} from 'react'
import type {LastDispatch} from '../model/types'

const key = (campaignId: number) => `otklik:last-dispatch:${campaignId}`

const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

const readRaw = (campaignId: number) => {
  try {
    return localStorage.getItem(key(campaignId))
  } catch {
    return null
  }
}

const parse = (raw: string | null): LastDispatch | null => {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<LastDispatch>
    if (typeof value.dispatchId !== 'string' || typeof value.startedAt !== 'string') return null
    return typeof value.scheduledAt === 'string'
      ? {dispatchId: value.dispatchId, startedAt: value.startedAt, scheduledAt: value.scheduledAt}
      : {dispatchId: value.dispatchId, startedAt: value.startedAt}
  } catch {
    return null
  }
}

export const saveLastDispatch = (campaignId: number, value: LastDispatch) => {
  try {
    localStorage.setItem(key(campaignId), JSON.stringify(value))
  } catch {
    // приватный режим или переполнено — просто не сможем открыть панель повторно
  }
  listeners.forEach(listener => listener())
}


export const getLastDispatch = (campaignId: number) => parse(readRaw(campaignId))

export const useLastDispatch = (campaignId: number) => {
  // снимок — строка: сравнивается по значению, поэтому стабилен между рендерами
  const raw = useSyncExternalStore(subscribe, () => readRaw(campaignId))
  return useMemo(() => parse(raw), [raw])
}
