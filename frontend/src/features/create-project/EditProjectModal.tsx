import {useId, useState} from "react";
import {Modal} from "@/shared/ui/modal";
import {InputLabel} from "@/shared/ui/fields/input-label";
import {ButtonsBlockDown} from "@/shared/ui/fields/buttons-block-down";
import {Notification} from "@/shared/ui/notification";
import {ApiError} from "@/shared/api";
import {type Project, type UpdateProjectRequest, useUpdateProject} from "@/entities/projects";

interface EditProjectModalProps {
  project: Project
  onClose: () => void
}

export const EditProjectModal = ({project, onClose}: EditProjectModalProps) => {
  const titleId = useId()
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description ?? '')
  const [nameError, setNameError] = useState<string>()
  const updateProject = useUpdateProject(project.id)

  const handleSave = () => {
    if (updateProject.isPending) return

    const trimmedName = name.trim()
    if (!trimmedName) {
      setNameError('Введите название проекта')
      return
    }
    if (trimmedName.length > 255) {
      setNameError('Название проекта должно содержать не более 255 символов')
      return
    }

    const trimmedDescription = description.trim()
    const nextDescription = trimmedDescription ? trimmedDescription : null
    const payload: UpdateProjectRequest = {}

    if (trimmedName !== project.name) payload.name = trimmedName
    if (nextDescription !== (project.description ?? null)) payload.description = nextDescription

    if (Object.keys(payload).length === 0) {
      onClose()
      return
    }

    updateProject.mutate(payload, {onSuccess: onClose})
  }

  return (
    <Modal onClose={() => { if (!updateProject.isPending) onClose() }} labelledBy={titleId}>
      <Modal.Header title="Редактировать проект" titleId={titleId}/>
      <Modal.Body>
        <InputLabel
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setNameError(undefined)
          }}
          type="Input"
          label="Название"
          error={nameError}
          disabled={updateProject.isPending}
        />
        <InputLabel
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          type="TextArea"
          label="Описание"
          disabled={updateProject.isPending}
        />
        {updateProject.isError && (
          <Notification
            type="alert"
            text={updateProject.error instanceof ApiError ? updateProject.error.message : 'Не удалось обновить проект'}
            fullWidth
          />
        )}
      </Modal.Body>
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={updateProject.isPending ? 'Сохраняем…' : 'Сохранить'}
          onAccept={handleSave}
          cancelTitle="Отмена"
          onCancel={() => { if (!updateProject.isPending) onClose() }}
          disabled={updateProject.isPending}
        />
      </Modal.Footer>
    </Modal>
  )
}
