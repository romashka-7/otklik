import { generatePath, useMatch, useNavigate } from 'react-router'
import { ROUTES } from '@/shared/config'
import { Switch } from '@/shared/ui/switch'

const sections = ['Рассылки', 'Шаблоны', 'Статистика']

export function ProjectNavigation({ projectId }: { projectId: number }) {
  const params = { projectId: String(projectId) }
  const isCampaigns = Boolean(useMatch(ROUTES.PROJECTS.CAMPAIGNS.BASE))
  const isStatistics = Boolean(useMatch(ROUTES.PROJECTS.STATISTICS))
  const navigate = useNavigate()
  const active = isCampaigns ? 'Рассылки' : isStatistics ? 'Статистика' : 'Шаблоны'

  return (
    <nav aria-label="Разделы проекта">
      <Switch options={sections} state={active} setState={(section) => {
        if (section === active) return
        const route = section === 'Рассылки'
          ? ROUTES.PROJECTS.CAMPAIGNS.BASE
          : section === 'Статистика'
            ? ROUTES.PROJECTS.STATISTICS
            : ROUTES.PROJECTS.TEMPLATES.BASE
        navigate(generatePath(route, params))
      }} />
    </nav>
  )
}
