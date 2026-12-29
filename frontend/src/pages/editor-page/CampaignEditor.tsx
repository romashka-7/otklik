import { useRef, useState } from 'react'
import { generatePath, useNavigate } from 'react-router'
import { type Campaign, type SendMode, useUpdateCampaign } from '@/entities/campaigns'
import { useSenders } from '@/entities/senders'
import { CreateTestMessageModal } from '@/features/create-test-message'
import { SaveTemplateModal } from '@/features/save-template'
import { ROUTES } from '@/shared/config'
import { Notification } from '@/shared/ui/notification'
import { EditorThemeAndType } from '@/widgets/editor-theme-and-type'
import { MailEditor, type MailEditorHandle } from '@/widgets/mail-editor'

export function CampaignEditor({ campaign }: { campaign: Campaign }) {
  const navigate = useNavigate()
  const editor = useRef<MailEditorHandle>(null)
  const [mailTheme, setMailTheme] = useState(campaign.subject)
  const [mailType, setMailType] = useState<SendMode>(campaign.sendMode)
  const [sender, setSender] = useState(campaign.senderId == null ? '' : String(campaign.senderId))
  const [dialog, setDialog] = useState<'test' | 'template' | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'alert' | 'check'; text: string }>()
  const [isSaving, setIsSaving] = useState(false)
  const update = useUpdateCampaign(campaign.id)
  const { data: senders } = useSenders(campaign.projectId)
  const sendersOptions = [
    { value: '', label: 'Выберите отправителя' },
    ...(senders ?? []).map(({ id, displayName, email }) => ({
      value: String(id),
      label: displayName ? `${displayName} <${email}>` : email,
    })),
  ]

  const back = () => navigate(generatePath(ROUTES.PROJECTS.CAMPAIGNS.BASE, { projectId: String(campaign.projectId) }))
  const readContent = async () => {
    if (!editor.current) throw new Error('Редактор ещё загружается')
    return editor.current.readContent()
  }
  const saveDraft = async () => {
    const content = await readContent()
    return update.mutateAsync({
      ...content,
      name: campaign.name,
      subject: mailTheme,
      sendMode: mailType,
      senderId: sender ? Number(sender) : null,
    })
  }

  const saveAndClose = async () => {
    if (isSaving) return
    setIsSaving(true)
    setFeedback(undefined)
    try {
      await saveDraft()
      back()
    } catch (error) {
      setFeedback({ type: 'alert', text: error instanceof Error ? error.message : 'Не удалось сохранить черновик.' })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <MailEditor
        ref={editor}
        initialContent={campaign}
        feedback={feedback && <Notification {...feedback} fullWidth />}
        header={{
          name: campaign.name,
          subject: mailTheme,
          onBack: back,
          backLabel: 'Вернуться к рассылкам',
          onSave: saveAndClose,
          saveLabel: isSaving ? 'Сохраняем…' : 'Сохранить черновик',
          disabled: isSaving,
          secondaryActions: [
            { label: 'Сохранить как шаблон', onClick: () => setDialog('template') },
            { label: 'Тестовое письмо', onClick: () => setDialog('test') },
          ],
        }}
        settings={(
          <EditorThemeAndType
            mailTheme={mailTheme}
            setMailTheme={setMailTheme}
            mainType={mailType}
            setMainType={setMailType}
            sendersOptions={sendersOptions}
            sender={sender}
            setSender={setSender}
          />
        )}
      />
      {dialog === 'test' && (
        <CreateTestMessageModal
          onClose={() => setDialog(null)}
          projectId={campaign.projectId}
          campaignId={campaign.id}
          saveDraft={saveDraft}
        />
      )}
      {dialog === 'template' && (
        <SaveTemplateModal
          fromCampaign
          projectId={campaign.projectId}
          initialName={campaign.name}
          readContent={readContent}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null)
            setFeedback({ type: 'check', text: 'Шаблон сохранён в проекте.' })
          }}
        />
      )}
    </>
  )
}
