import { useState } from 'react'
import { generatePath, useNavigate, useParams, useSearchParams } from 'react-router'
import { useProject } from '@/entities/projects'
import { useTemplate } from '@/entities/template'
import { CreateCampaignModal } from '@/features/create-campaign'
import { NotFoundPage } from '@/pages/notfound-page'
import { ROUTES } from '@/shared/config'
import { Notification } from '@/shared/ui/notification'
import { Skeleton, SkeletonGroup } from '@/shared/ui/skeleton'
import { TitlePageBlock } from '@/shared/ui/title-page-block'
import layout from '@/shared/ui/viewport-list/ViewportList.module.css'
import styles from './TemplatesPage.module.css'

function TemplatePreview({ projectId, templateId }: { projectId: number; templateId: number }) {
  const navigate = useNavigate()
  const [search] = useSearchParams()
  const { data: template, isPending, error, refetch } = useTemplate(templateId)
  const { data: sourceProject } = useProject(template?.projectId)
  const [usesTemplate, setUsesTemplate] = useState(false)
  const foreign = template !== undefined && template.projectId !== projectId
  const catalog = generatePath(ROUTES.PROJECTS.TEMPLATES.BASE, { projectId: String(projectId) })
  const back = () => {
    const next = new URLSearchParams(search)
    if (foreign && !next.has('scope')) next.set('scope', 'all')
    navigate({ pathname: catalog, search: next.toString() })
  }

  if (foreign && !template?.isPublic && !error) return <NotFoundPage />

  return (
    <main className={layout.page}>
      {isPending && (
        <SkeletonGroup label="Загрузка шаблона…" className={styles.pageSkeleton}>
          <div className={styles.headerSkeleton} aria-hidden="true">
            <div className={styles.headerSkeletonLeft}>
              <Skeleton width={36} height={36} variant="circle" />
              <div className={styles.headerSkeletonText}>
                <Skeleton width={240} height={32} />
                <Skeleton width={180} height={18} />
              </div>
            </div>
            <Skeleton width={220} height={40} variant="pill" />
          </div>
          <div className={styles.preview} aria-hidden="true">
            <div className={styles.previewSheetSkeleton}>
              <Skeleton width="56%" height={26} />
              <Skeleton width="94%" height={16} />
              <Skeleton width="86%" height={16} />
              <Skeleton width="100%" height={180} variant="rect" />
              <Skeleton width="88%" height={16} />
              <Skeleton width="62%" height={16} />
              <Skeleton width={160} height={40} variant="pill" />
            </div>
          </div>
        </SkeletonGroup>
      )}
      {!isPending && (
        <TitlePageBlock
          mainTitle={template?.name ?? 'Шаблон'}
          description={foreign ? (sourceProject ? `Публичный шаблон проекта «${sourceProject.name}»` : 'Публичный шаблон другого проекта') : 'Предпросмотр письма'}
          isError={Boolean(error)}
          isEmpty={Boolean(error)}
          handleCreateClick={() => setUsesTemplate(true)}
          handleBack={back}
          backLabel="Вернуться к шаблонам"
          buttonText="Использовать в рассылке"
          errorMessage={error?.message ?? ''}
          onRetry={() => refetch()}
        />
      )}
      {template && !error && (
        <>
          {foreign && <Notification type="info" text="Шаблон можно использовать в рассылке. Редактирование доступно в проекте-владельце." fullWidth />}
          <div className={styles.preview}>
            {template.htmlBody
              ? <iframe className={styles.frame} title="Предпросмотр письма" sandbox="" referrerPolicy="no-referrer" srcDoc={template.htmlBody} />
              : <p>В шаблоне пока нет содержимого.</p>}
          </div>
          {usesTemplate && (
            <CreateCampaignModal projectId={projectId} template={template} onClose={() => setUsesTemplate(false)} />
          )}
        </>
      )}
    </main>
  )
}

export function TemplatePreviewPage() {
  const params = useParams()
  const projectId = Number(params.projectId)
  const templateId = Number(params.templateId)
  if (![projectId, templateId].every((id) => Number.isSafeInteger(id) && id > 0)) return <NotFoundPage />
  return <TemplatePreview key={`${projectId}:${templateId}`} projectId={projectId} templateId={templateId} />
}
