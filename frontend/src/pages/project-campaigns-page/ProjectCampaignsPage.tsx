import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useAllProjectCampaigns, useCampaigns } from '@/entities/campaigns'
import { CampaignsTable, CampaignsTableSkeleton } from '@/entities/campaigns/ui/campaigns-table'
import { useProject } from '@/entities/projects'
import { CreateCampaignModal } from '@/features/create-campaign'
import { NotFoundPage } from '@/pages/notfound-page'
import { ROUTES } from '@/shared/config'
import { useModal } from '@/shared/lib/use-modal'
import { EmptyState } from '@/shared/ui/empty-state'
import { Notification } from '@/shared/ui/notification'
import { Switch } from '@/shared/ui/switch'
import { TitlePageBlock } from '@/shared/ui/title-page-block'
import { useViewportList, ViewportPagination } from '@/shared/ui/viewport-list'
import layout from '@/shared/ui/viewport-list/ViewportList.module.css'
import { ProjectNavigation } from '@/widgets/project-navigation'
import styles from './ProjectCampaignsPage.module.css'

type PeriodPreset = 'За всё время' | '7 дней' | '30 дней' | 'Свой период'
const PERIOD_OPTIONS: PeriodPreset[] = ['За всё время', '7 дней', '30 дней', 'Свой период']

const toDateInputValue = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const parseLocalDate = (value: string) => {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 0, 0, 0, 0)
}

function ProjectCampaigns({ projectId }: { projectId: number }) {
  const navigate = useNavigate()
  const { listRef, page, size, setPage } = useViewportList()
  const [preset, setPreset] = useState<PeriodPreset>('За всё время')
  const [customFrom, setCustomFrom] = useState(() => {
    const date = new Date()
    date.setDate(date.getDate() - 29)
    return toDateInputValue(date)
  })
  const [customTo, setCustomTo] = useState(() => toDateInputValue(new Date()))
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc')

  const isClientMode = preset !== 'За всё время' || sortOrder !== 'desc'
  const pagedQuery = useCampaigns(projectId, { page, size }, !isClientMode)
  const allQuery = useAllProjectCampaigns(projectId, isClientMode)

  const activeQuery = isClientMode ? allQuery : pagedQuery
  const isLoading = activeQuery.isPending || activeQuery.isPlaceholderData
  const isError = activeQuery.isError

  const customError = useMemo(() => {
    if (preset !== 'Свой период') return undefined
    if (!customFrom || !customTo) return 'Укажите обе даты периода'
    if (customFrom > customTo) return 'Дата начала не может быть позже даты окончания'
    return undefined
  }, [preset, customFrom, customTo])

  const dateBounds = useMemo(() => {
    if (preset === 'За всё время') return undefined
    if (preset === '7 дней' || preset === '30 дней') {
      const days = preset === '7 дней' ? 7 : 30
      const now = new Date()
      const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0).getTime()
      const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1), 0, 0, 0, 0).getTime()
      return { from, to }
    }
    if (customError) return undefined
    const from = parseLocalDate(customFrom).getTime()
    const toDate = parseLocalDate(customTo)
    toDate.setDate(toDate.getDate() + 1)
    return { from, to: toDate.getTime() }
  }, [preset, customError, customFrom, customTo])

  const filteredAndSorted = useMemo(() => {
    if (!isClientMode) return []
    const items = allQuery.data ?? []
    const filtered = dateBounds
      ? items.filter((campaign) => {
          const updatedMs = Date.parse(campaign.updatedAt)
          if (Number.isNaN(updatedMs)) return false
          return updatedMs >= dateBounds.from && updatedMs < dateBounds.to
        })
      : [...items]

    return filtered.sort((a, b) => {
      const aTime = Date.parse(a.updatedAt)
      const bTime = Date.parse(b.updatedAt)
      const cmp = Number.isNaN(aTime) || Number.isNaN(bTime)
        ? a.updatedAt.localeCompare(b.updatedAt)
        : aTime - bTime
      const order = cmp !== 0 ? cmp : a.id - b.id
      return sortOrder === 'desc' ? -order : order
    })
  }, [isClientMode, allQuery.data, dateBounds, sortOrder])

  const totalElements = isClientMode ? filteredAndSorted.length : pagedQuery.data?.totalElements
  const campaigns = isClientMode
    ? filteredAndSorted.slice(page * size, (page + 1) * size)
    : (pagedQuery.data?.items ?? [])

  const { data: project } = useProject(projectId)
  const isEmpty = !isError && !isLoading && totalElements === 0
  const createCampaignModal = useModal()

  const handlePresetChange = (next: string) => {
    setPreset(next as PeriodPreset)
    setPage(0)
  }

  const handleToggleSort = () => {
    setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
    setPage(0)
  }

  return (
    <main data-viewport-list className={`${layout.page} ${layout.viewport}`}>
      <TitlePageBlock
        isError={isError}
        isEmpty={isError}
        handleBack={() => navigate(ROUTES.PROJECTS.BASE)}
        backLabel="Вернуться к проектам"
        handleCreateClick={() => createCampaignModal.openModal('')}
        onRetry={() => activeQuery.refetch()}
        mainTitle={project?.name ?? 'Проект'}
        buttonText="Создать рассылку"
        description={project?.description ?? ''}
        errorMessage="Не удалось загрузить рассылки. Проверьте соединение и повторите попытку."
      />
      <div className={styles.controlsBar}>
        <ProjectNavigation projectId={projectId} />

        <section className={styles.filters} aria-label="Фильтр периода">
          <Switch options={PERIOD_OPTIONS} state={preset} setState={handlePresetChange} />
          {preset === 'Свой период' && (
            <div className={styles.customPeriod}>
              <label className={styles.dateField}>
                <span>От</span>
                <input
                  type="date"
                  className={styles.dateInput}
                  value={customFrom}
                  onChange={(e) => {
                    setCustomFrom(e.target.value)
                    setPage(0)
                  }}
                />
              </label>
              <label className={styles.dateField}>
                <span>До</span>
                <input
                  type="date"
                  className={styles.dateInput}
                  value={customTo}
                  onChange={(e) => {
                    setCustomTo(e.target.value)
                    setPage(0)
                  }}
                />
              </label>
            </div>
          )}
        </section>
      </div>
      {customError && <Notification type="alert" text={customError} fullWidth />}
      <div ref={listRef} className={`${layout.results} ${styles.results}`}>
        {isLoading && <CampaignsTableSkeleton rows={Math.min(Math.max(size, 5), 8)} />}
        {isEmpty && (
          <div className={layout.empty}>
            <EmptyState
              title={preset === 'За всё время' ? 'Рассылок пока нет' : 'За выбранный период рассылок не найдено'}
              description={preset === 'За всё время' ? 'Создайте письмо и сохраните его как черновик' : 'Попробуйте выбрать другой диапазон дат обновления'}
            />
          </div>
        )}
        {!isError && !isLoading && campaigns.length > 0 && (
          <CampaignsTable
            campaigns={campaigns}
            sortOrder={sortOrder}
            onToggleSort={handleToggleSort}
          />
        )}
      </div>
      <ViewportPagination page={page} size={size} setPage={setPage} total={isError ? undefined : totalElements} isLoading={isLoading} />
      {createCampaignModal.state.isOpen && (
        <CreateCampaignModal projectId={projectId} onClose={createCampaignModal.closeModal} />
      )}
    </main>
  )
}

export function ProjectCampaignsPage() {
  const projectId = Number(useParams().projectId)
  if (!Number.isSafeInteger(projectId) || projectId <= 0) return <NotFoundPage />
  return <ProjectCampaigns key={projectId} projectId={projectId} />
}
