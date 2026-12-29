import {useId} from "react";
import {Modal} from "@/shared/ui/modal";
import {ButtonsBlockDown} from "@/shared/ui/fields/buttons-block-down";
import {Notification} from "@/shared/ui/notification";
import {ApiError} from "@/shared/api";
import {type Project, useDeleteProject} from "@/entities/projects";

interface DeleteProjectModalProps {
  project: Project
  onClose: () => void
}

export const DeleteProjectModal = ({project, onClose}: DeleteProjectModalProps) => {
  const titleId = useId()
  const deleteProject = useDeleteProject()

  const handleDelete = () => {
    if (deleteProject.isPending) return
    deleteProject.mutate(project.id, {onSuccess: onClose})
  }

  const errorMessage = deleteProject.error
    ? deleteProject.error instanceof ApiError
      ? deleteProject.error.message
      : 'Не удалось удалить проект'
    : undefined

  return (
    <Modal onClose={() => { if (!deleteProject.isPending) onClose() }} labelledBy={titleId}>
      <Modal.Header
        title={`Удалить проект «${project.name}»?`}
        titleId={titleId}
        description="Проект и его рассылки будут скрыты из списков и отчётов. Удаление невозможно, пока в проекте есть активные рассылки."
      />
      {errorMessage && (
        <Modal.Body>
          <Notification type="alert" text={errorMessage} fullWidth/>
        </Modal.Body>
      )}
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={deleteProject.isPending ? 'Удаляем…' : 'Удалить'}
          onAccept={handleDelete}
          cancelTitle="Отмена"
          onCancel={() => { if (!deleteProject.isPending) onClose() }}
          disabled={deleteProject.isPending}
        />
      </Modal.Footer>
    </Modal>
  )
}
