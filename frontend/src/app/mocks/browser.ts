import {setupWorker} from "msw/browser";
import {sessionsHandlers} from "@/entities/session/api/mocks.ts";
import {projectsHandlers} from "@/entities/projects/api/mocks.ts";
import {campaignsHandlers} from "@/entities/campaigns/api/mocks.ts";
import {sendersHandlers} from "@/entities/senders/api/mocks.ts";
import {recipientsHandlers} from '@/entities/recipients/api/mocks.ts'
import {launchHandlers} from './launch.ts'
import {templatesHandlers} from '@/entities/template/api/mocks'


export const worker = setupWorker(
  ...sessionsHandlers,
  ...projectsHandlers,
  ...campaignsHandlers,
  ...sendersHandlers,
  ...recipientsHandlers,
  ...launchHandlers,
  ...templatesHandlers,
)
