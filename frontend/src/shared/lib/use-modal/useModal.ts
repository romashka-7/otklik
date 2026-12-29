import {useCallback, useState} from "react";

type ModalState<T> = {isOpen: false, data: null} | {isOpen: true, data: T}

export const useModal = () => {
  const [state, setState] = useState<ModalState<unknown>>({
    isOpen: false,
    data: null,
  });

  const openModal = useCallback((data: unknown) => {
    setState({
      isOpen: true,
      data
    })
  }, [])

  const closeModal = useCallback(() => {
    setState({
      isOpen: false,
      data: null,
    })
  }, [])

  return {
    state,
    openModal,
    closeModal,
  }
}