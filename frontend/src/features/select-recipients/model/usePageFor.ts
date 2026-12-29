import {useState} from 'react'

export const usePageFor = (key: string) => {
  const [state, setState] = useState({key, page: 0})
  const page = state.key === key ? state.page : 0
  const setPage = (page: number) => setState({key, page})
  return [page, setPage] as const
}
