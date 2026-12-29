import { useState } from 'react'
import { generatePath, useNavigate } from 'react-router'
import { type Project, useProjects } from '@/entities/projects'
import { ProjectCard, ProjectCardSkeleton } from '@/entities/projects/ui/project-card'
import { CreateProjectModal, DeleteProjectModal, EditProjectModal } from '@/features/create-project'
import { CreateSenderModal } from '@/features/create-sender'
import { ProjectGroupsModal } from '@/features/select-recipients'
import { ROUTES } from '@/shared/config'
import { useModal } from '@/shared/lib/use-modal'
import { EmptyState } from '@/shared/ui/empty-state'
import { SkeletonGroup } from '@/shared/ui/skeleton'
import { TitlePageBlock } from '@/shared/ui/title-page-block'
import { ScrollFadeList, useViewportList, ViewportPagination } from '@/shared/ui/viewport-list'
import layout from '@/shared/ui/viewport-list/ViewportList.module.css'
import styles from './ProjectsPage.module.css'

export function ProjectsPage() {
  const navigate = useNavigate()
  const { listRef, page, size, setPage } = useViewportList({ fixedRows: 3 })
  const { data, isPending, isPlaceholderData, isError, refetch } = useProjects({ page, size })
  const isLoading = isPending || isPlaceholderData
  const projects = data?.items ?? []
  const isEmpty = !isError && !isLoading && data?.totalElements === 0
  const createProjectModal = useModal()
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [senderProject, setSenderProject] = useState<Project | null>(null)
  const [groupsProject, setGroupsProject] = useState<Project | null>(null)
  const [deletingProject, setDeletingProject] = useState<Project | null>(null)
  const create = () => createProjectModal.openModal('')

  return (
    <main data-viewport-list className={`${layout.page} ${layout.viewport}`}>
      <TitlePageBlock
        isError={isError}
        isEmpty={isEmpty || isError}
        handleCreateClick={create}
        onRetry={() => refetch()}
        mainTitle="Проекты"
        buttonText="Создать проект"
        description="Проекты объединяют рассылки одного направления"
        errorMessage="Не удалось загрузить проекты. Проверьте соединение и повторите попытку."
      />
      <ScrollFadeList ref={listRef} className={`${layout.cards} ${styles.results}`} scrollResetKey={page}>
        {isLoading && (
          <SkeletonGroup label="Загрузка проектов…" className={layout.grid}>
            {Array.from({ length: Math.min(Math.max(size, 6), 9) }, (_, i) => (
              <ProjectCardSkeleton key={i} />
            ))}
          </SkeletonGroup>
        )}
        {isEmpty && (
          <div className={layout.empty}>
            <EmptyState
              title="Проектов пока нет"
              description="Создайте первый проект, чтобы готовить в нём рассылки"
              buttonText="Создать проект"
              onClick={create}
            />
          </div>
        )}
        {!isError && !isLoading && projects.length > 0 && (
          <section className={layout.grid} aria-label="Проекты">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                name={project.name}
                description={project.description}
                onClick={() => navigate(generatePath(ROUTES.PROJECTS.CAMPAIGNS.BASE, { projectId: String(project.id) }))}
                onEdit={() => setEditingProject(project)}
                onAddSender={() => setSenderProject(project)}
                onManageGroups={() => setGroupsProject(project)}
                onDelete={() => setDeletingProject(project)}
              />
            ))}
          </section>
        )}
      </ScrollFadeList>
      <ViewportPagination page={page} size={size} setPage={setPage} total={isError ? undefined : data?.totalElements} isLoading={isLoading} />
      {createProjectModal.state.isOpen && <CreateProjectModal onClose={createProjectModal.closeModal} />}
      {editingProject && <EditProjectModal project={editingProject} onClose={() => setEditingProject(null)} />}
      {senderProject && <CreateSenderModal projectId={senderProject.id} onClose={() => setSenderProject(null)} />}
      {groupsProject && (
        <ProjectGroupsModal
          projectId={groupsProject.id}
          projectName={groupsProject.name}
          onClose={() => setGroupsProject(null)}
        />
      )}
      {deletingProject && <DeleteProjectModal project={deletingProject} onClose={() => setDeletingProject(null)} />}
    </main>
  )
}
