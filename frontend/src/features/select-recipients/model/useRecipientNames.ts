import {useCallback, useState} from 'react'
import type {Employee, Group} from '@/entities/recipients'

type Names = Record<number, string>

const merge = (prev: Names, entries: [number, string][]) => {
  const fresh = entries.filter(([id, name]) => prev[id] !== name)
  return fresh.length ? {...prev, ...Object.fromEntries(fresh)} : prev
}

export const shortName = (fullName: string) => {
  const [last, ...rest] = fullName.trim().split(/\s+/)
  return [last, ...rest.map(part => `${part[0]}.`)].join(' ')
}

export const useRecipientNames = () => {
  const [groups, setGroups] = useState<Names>({})
  const [employees, setEmployees] = useState<Names>({})

  const rememberGroups = useCallback(
    (items: Group[]) => setGroups(prev => merge(prev, items.map(g => [g.id, g.name]))),
    [],
  )
  const rememberEmployees = useCallback(
    (items: Employee[]) => setEmployees(prev => merge(prev, items.map(e => [e.id, shortName(e.fullName)]))),
    [],
  )

  return {groups, employees, rememberGroups, rememberEmployees}
}
