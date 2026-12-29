import { useRef, useState } from 'react'
import { generatePath, useNavigate, useParams } from 'react-router'
import { useProject } from '@/entities/projects'
import { useTemplate, type Template } from '@/entities/template'
import { SaveTemplateModal, TemplateVisibilityModal } from '@/features/save-template'
import { NotFoundPage } from '@/pages/notfound-page'
import { ROUTES } from '@/shared/config'
import { Button } from '@/shared/ui/buttons/blue-button'
import { Notification } from '@/shared/ui/notification'
import { MailEditor, MailEditorSkeleton, type MailEditorHandle } from '@/widgets/mail-editor'

const emptyLetter = { htmlBody: '', editorState: null }

function TemplateEditor({ projectId, template }: { projectId: number; template?: Template }) {
  const navigate = useNavigate()
  const editor = useRef<MailEditorHandle>(null)
  const { data: project } = useProject(projectId)
  const [dialog, setDialog] = useState<'save' | 'visibility' | null>(null)
  const back = () => navigate(generatePath(ROUTES.PROJECTS.TEMPLATES.BASE, { projectId: String(projectId) }))
  const readContent = async () => {
    if (!editor.current) throw new Error('Редактор ещё загружается')
    return editor.current.readContent()
  }

  return (
    <>
      <MailEditor
        ref={editor}
        startEmpty
        initialContent={template ?? emptyLetter}
        header={{
          name: project ? `Шаблон · ${project.name}` : 'Шаблон',
          subject: template?.name ?? 'Новый шаблон',
          onBack: back,
          backLabel: 'Вернуться к шаблонам',
          onSave: () => setDialog('save'),
          saveLabel: 'Сохранить',
          secondaryActions: template && [{
            label: template.isPublic ? 'Скрыть шаблон' : 'Сделать публичным',
            onClick: () => setDialog('visibility'),
          }],
        }}
      />
      {dialog === 'save' && (
        <SaveTemplateModal
          projectId={projectId}
          templateId={template?.id}
          initialName={template?.name}
          readContent={readContent}
          onClose={() => setDialog(null)}
          onSaved={back}
        />
      )}
      {dialog === 'visibility' && template && (
        <TemplateVisibilityModal template={template} onClose={() => setDialog(null)} />
      )}
    </>
  )
}

function EditTemplate({ projectId, templateId }: { projectId: number; templateId: number }) {
  const { data, isPending, error, refetch } = useTemplate(templateId)
  if (isPending) return <MailEditorSkeleton label="Загрузка шаблона…" />
  if (error) return (
    <div>
      <Notification type="alert" text={error.message} fullWidth />
      <Button type="secondary" size="S" label="Повторить" onClick={() => refetch()} />
    </div>
  )
  if (!data || data.projectId !== projectId) return <NotFoundPage />
  return <TemplateEditor key={templateId} projectId={projectId} template={data} />
}

export function TemplateEditorPage() {
  const params = useParams()
  const projectId = Number(params.projectId)
  const templateId = Number(params.templateId)
  if (!Number.isSafeInteger(projectId) || projectId <= 0) return <NotFoundPage />
  if (params.templateId === undefined) return <TemplateEditor key={projectId} projectId={projectId} />
  if (!Number.isSafeInteger(templateId) || templateId <= 0) return <NotFoundPage />
  return <EditTemplate projectId={projectId} templateId={templateId} />
}
