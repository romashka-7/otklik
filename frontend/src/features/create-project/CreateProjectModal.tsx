import {useState} from "react";
import {Modal} from "@/shared/ui/modal";
import {InputLabel} from "@/shared/ui/fields/input-label";
import {ButtonsBlockDown} from "@/shared/ui/fields/buttons-block-down";
import {Notification} from "@/shared/ui/notification";
import {useCreateProject} from "@/entities/projects";

interface CreateProjectModalProps {
  onClose: () => void;
}

export const CreateProjectModal = ({onClose}: CreateProjectModalProps) => {

  const [name, setName] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [nameError, setNameError] = useState<string>()

  const createProject = useCreateProject()

  const handleCreate = () => {
    if (createProject.isPending) return

    const trimmedName = name.trim()
    if (!trimmedName) {
      setNameError('Введите название проекта')
      return
    }
    if (trimmedName.length > 255) {
      setNameError('Название проекта должно содержать не более 255 символов')
      return
    }

    createProject.mutate(
      { name: trimmedName, description: description.trim() },
      { onSuccess: onClose },
    )
  }

  return (
    <Modal
      onClose={onClose}
    >
      <Modal.Header
        title="Новый проект"
      />
      <Modal.Body>
        <InputLabel
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setNameError(undefined)
          }}
          type={'Input'}
          label={'Название'}
          error={nameError}
        />
        <InputLabel
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          type={'TextArea'}
          label={'Описание'}
        />
        {
          createProject.isError && (
            <Notification type={'alert'} text={createProject.error.message}/>
          )
        }
      </Modal.Body>
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={createProject.isPending ? 'Создаём…' : 'Создать'}
          onAccept={handleCreate}
          cancelTitle={'Отмена'}
          onCancel={onClose}
        />
      </Modal.Footer>
    </Modal>
  )
}
