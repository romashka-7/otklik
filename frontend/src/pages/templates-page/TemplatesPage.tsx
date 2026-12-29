import { useState, type ReactNode } from 'react'
import { generatePath, useNavigate, useParams, useSearchParams } from 'react-router'
import { useProject, useProjectOptions } from '@/entities/projects'
import { TemplateCard, TemplateCardSkeleton, useTemplates, type TemplateScope, type TemplateSummary } from '@/entities/template'
import { CreateCampaignModal } from '@/features/create-campaign'
import { DeleteTemplateModal, TemplateVisibilityModal } from '@/features/save-template'
import { NotFoundPage } from '@/pages/notfound-page'
import { TemplateIcon } from '@/shared/assets/icons'
import { ROUTES } from '@/shared/config'
import { EmptyState } from '@/shared/ui/empty-state'
import { Select } from '@/shared/ui/fields/select'
import { NavMenuButtons } from '@/shared/ui/nav-menu'
import { Skeleton, SkeletonGroup } from '@/shared/ui/skeleton'
import { TitlePageBlock } from '@/shared/ui/title-page-block'
import { ScrollFadeList, useViewportList, ViewportPagination } from '@/shared/ui/viewport-list'
import layout from '@/shared/ui/viewport-list/ViewportList.module.css'
import { ProjectNavigation } from '@/widgets/project-navigation'
import styles from './TemplatesPage.module.css'

const dateFormat = new Intl.DateTimeFormat('ru-RU', { year: 'numeric', month: '2-digit', day: '2-digit' })
const scopeOptions: { name: string; value: TemplateScope }[] = [
  { name: 'Шаблоны проекта', value: 'own' },
  { name: 'Публичные', value: 'public' },
  { name: 'Все', value: 'all' },
]
const emptyTitles: Record<TemplateScope, string> = {
  own: 'В проекте пока нет шаблонов',
  public: 'В других проектах пока нет публичных шаблонов',
  all: 'Шаблонов пока нет',
}
type TemplateAction = { type: 'use' | 'visibility' | 'delete'; template: TemplateSummary }

function TemplateCatalog({ projectId, projectPicker }: {
  projectId: number
  projectPicker?: ReactNode
}) {
  const navigate = useNavigate()
  const [search, setSearch] = useSearchParams()
  const { listRef, page, size, setPage } = useViewportList({ fixedRows: 3 })
  const { data: project } = useProject(projectPicker ? undefined : projectId)
  const requestedScope = search.get('scope')
  const activeScope = scopeOptions.find(({ value }) => value === requestedScope) ?? scopeOptions[0]
  const scope = activeScope.value
  const { data, isPending, error, refetch } = useTemplates(projectId, scope)
  const total = error ? undefined : data?.length
  const templates = data?.slice(page * size, (page + 1) * size) ?? []
  const [action, setAction] = useState<TemplateAction | null>(null)
  const params = { projectId: String(projectId) }
  const create = () => navigate(generatePath(ROUTES.PROJECTS.TEMPLATES.NEW, params))
  const changeScope = (name: string) => {
    const nextScope = scopeOptions.find((option) => option.name === name)?.value
    if (!nextScope || nextScope === scope) return
    const next = new URLSearchParams(search)
    if (nextScope !== 'own') next.set('scope', nextScope)
    else next.delete('scope')
    next.delete('page')
    setSearch(next)
  }

  return (
    <main data-viewport-list className={`${layout.page} ${layout.viewport}`}>
      <TitlePageBlock
        mainTitle={projectPicker ? 'Шаблоны' : project?.name ?? 'Проект'}
        description={projectPicker ? 'Готовые письма для рассылок проекта' : project?.description ?? ''}
        isError={Boolean(error)}
        isEmpty={Boolean(error)}
        handleCreateClick={create}
        handleBack={projectPicker ? undefined : () => navigate(ROUTES.PROJECTS.BASE)}
        backLabel="Вернуться к проектам"
        buttonText="Создать шаблон"
        errorMessage={error?.message ?? 'Не удалось загрузить шаблоны'}
        onRetry={() => refetch()}
      />
      {!projectPicker && <ProjectNavigation projectId={projectId} />}
      <div className={styles.toolbar}>
        {projectPicker}
        <NavMenuButtons options={scopeOptions} state={activeScope.name} setState={changeScope} />
      </div>
      <ScrollFadeList
        ref={listRef}
        className={`${layout.cards} ${styles.results}`}
        scrollResetKey={`${projectId}:${scope}:${page}`}
      >
        {isPending && (
          <SkeletonGroup label="Загрузка шаблонов…" className={layout.grid}>
            {Array.from({ length: 6 }, (_, i) => (
              <TemplateCardSkeleton key={i} />
            ))}
          </SkeletonGroup>
        )}
        {data?.length === 0 && !error && (
          <div className={layout.empty}>
            <EmptyState
              icon={TemplateIcon}
              title={emptyTitles[scope]}
              description={scope === 'public' ? undefined : 'Создайте шаблон или сохраните письмо из редактора рассылки.'}
            />
          </div>
        )}
        {!error && templates.length > 0 && (
          <section className={layout.grid} aria-label="Шаблоны писем">
            {templates.map((template) => {
              const own = template.projectId === projectId
              const templateParams = { ...params, templateId: String(template.id) }
              const updated = new Date(template.updatedAt)
              return (
                <TemplateCard
                  key={template.id}
                  name={template.name}
                  updatedAt={Number.isNaN(updated.getTime()) ? '' : `Обновлён ${dateFormat.format(updated)}`}
                  isPublic={template.isPublic}
                  onUse={() => setAction({ type: 'use', template })}
                  onPreview={() => navigate({
                    pathname: generatePath(ROUTES.PROJECTS.TEMPLATES.DETAIL, templateParams),
                    search: search.toString(),
                  })}
                  onEdit={own ? () => navigate(generatePath(ROUTES.PROJECTS.TEMPLATES.EDITOR, templateParams)) : undefined}
                  onChangeVisibility={own ? () => setAction({ type: 'visibility', template }) : undefined}
                  onDelete={own ? () => setAction({ type: 'delete', template }) : undefined}
                />
              )
            })}
          </section>
        )}
      </ScrollFadeList>
      <ViewportPagination page={page} size={size} total={total} setPage={setPage} isLoading={isPending} />
      {action?.type === 'use' && (
        <CreateCampaignModal projectId={projectId} template={action.template} onClose={() => setAction(null)} />
      )}
      {action?.type === 'visibility' && (
        <TemplateVisibilityModal template={action.template} onClose={() => setAction(null)} />
      )}
      {action?.type === 'delete' && (
        <DeleteTemplateModal template={action.template} onClose={() => setAction(null)} />
      )}
    </main>
  )
}

function GlobalTemplates() {
  const [search, setSearch] = useSearchParams()
  const { data: projects = [], isPending, error, refetch } = useProjectOptions()

  if (isPending) {
    return (
      <main data-viewport-list className={`${layout.page} ${layout.viewport}`}>
        <SkeletonGroup label="Загрузка проектов…" className={styles.pageSkeleton}>
          <div className={styles.headerSkeleton} aria-hidden="true">
            <div className={styles.headerSkeletonText}>
              <Skeleton width={200} height={36} />
              <Skeleton width={300} height={18} />
            </div>
            <Skeleton width={160} height={40} variant="pill" />
          </div>
          <div className={styles.toolbarSkeleton} aria-hidden="true">
            <Skeleton width={280} height={36} variant="rect" />
            <Skeleton width={240} height={32} variant="pill" />
          </div>
          <ScrollFadeList className={`${layout.cards} ${styles.results}`}>
            <div className={layout.grid} aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => (
                <TemplateCardSkeleton key={i} />
              ))}
            </div>
          </ScrollFadeList>
        </SkeletonGroup>
      </main>
    )
  }
  if (error || projects.length === 0) {
    return (
      <main data-viewport-list className={`${layout.page} ${layout.viewport}`}>
        <TitlePageBlock
          mainTitle="Шаблоны"
          description="Готовые письма для рассылок проекта"
          isError={Boolean(error)}
          isEmpty
          errorMessage={error?.message ?? ''}
          buttonText=""
          handleCreateClick={() => refetch()}
        />
        {!error && (
          <div className={layout.empty}>
            <EmptyState title="Проектов пока нет" description="Создайте проект, чтобы работать с шаблонами." />
          </div>
        )}
      </main>
    )
  }

  const project = projects.find(({ id }) => String(id) === search.get('project')) ?? projects[0]
  return (
    <TemplateCatalog
      key={project.id}
      projectId={project.id}
      projectPicker={
        <label className={styles.projectPicker}>
          Проект
          <Select
            value={String(project.id)}
            options={projects.map(({ id, name }) => ({ value: String(id), label: name }))}
            onChange={(event) => {
              const next = new URLSearchParams(search)
              next.set('project', event.target.value)
              next.delete('page')
              setSearch(next)
            }}
          />
        </label>
      }
    />
  )
}

export function TemplatesPage() {
  const { projectId: routeProject } = useParams()
  if (routeProject === undefined) return <GlobalTemplates />
  const projectId = Number(routeProject)
  if (!Number.isSafeInteger(projectId) || projectId <= 0) return <NotFoundPage />
  return <TemplateCatalog key={projectId} projectId={projectId} />
}
