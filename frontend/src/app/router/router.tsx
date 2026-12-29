import {createBrowserRouter, Navigate} from 'react-router'
import { ROUTES } from '@/shared/config/ROUTES'

import { LoginPage } from '@/pages/login-page'
import {MainPage} from "@/pages/main-page";
import {ProjectsPage} from "@/pages/projects-page";
import {NotFoundPage} from "@/pages/notfound-page";
import {ProtectedRoute} from "@/app/router/ProtectedRoute.tsx";
import {ProjectCampaignsPage} from "@/pages/project-campaigns-page";
import {EditorPage} from "@/pages/editor-page";
import {ReminderEditorPage} from "@/pages/reminder-editor-page";
import { TemplatesPage, TemplatePreviewPage } from '@/pages/templates-page'
import { TemplateEditorPage } from '@/pages/template-editor-page'
import { ProjectStatisticsPage, CampaignStatisticsPage } from '@/pages/project-statistics-page'

export const router = createBrowserRouter([
  {
    path: ROUTES.LOGIN,
    element: <LoginPage />,
  },
  {
    element: <ProtectedRoute/>,
    children: [
      {
        path: ROUTES.MAIN,
        element: <MainPage/>,
        children: [
          {
            index: true,
            element: <Navigate to={ROUTES.PROJECTS.BASE} replace/>
          },
          {
            path: ROUTES.TEMPLATES.BASE,
            element: <TemplatesPage />,
          },
          {
            path: ROUTES.STATISTICS.BASE,
            element: <ProjectStatisticsPage />,
          },
          {
            path: ROUTES.PROJECTS.BASE,
            children: [
              {
                index: true,
                element: <ProjectsPage/>,
              },
              {
                path: ROUTES.PROJECTS.CAMPAIGNS.BASE,
                element: <ProjectCampaignsPage/>
              },
              {
                path: ROUTES.PROJECTS.STATISTICS,
                element: <ProjectStatisticsPage/>
              },
              {
                path: ROUTES.PROJECTS.CAMPAIGN_STATISTICS,
                element: <CampaignStatisticsPage/>
              },
              {
                path: ROUTES.PROJECTS.TEMPLATES.BASE,
                element: <TemplatesPage />,
              },
              {
                path: ROUTES.PROJECTS.TEMPLATES.DETAIL,
                element: <TemplatePreviewPage />,
              },
            ]
          }
        ]
      },
      {
        path: ROUTES.PROJECTS.CAMPAIGNS.EDITOR,
        element: <EditorPage/>
      },
      {
        path: ROUTES.PROJECTS.CAMPAIGNS.REMINDER_NEW,
        element: <ReminderEditorPage/>
      },
      {
        path: ROUTES.PROJECTS.TEMPLATES.NEW,
        element: <TemplateEditorPage />,
      },
      {
        path: ROUTES.PROJECTS.TEMPLATES.EDITOR,
        element: <TemplateEditorPage />,
      },
    ]
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
])
