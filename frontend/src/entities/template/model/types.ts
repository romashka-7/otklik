import type { MailContent } from '@/entities/editor/model/mail-content'

export type TemplateScope = 'own' | 'public' | 'all'

export interface TemplateSummary {
  id: number
  projectId: number
  name: string
  isPublic: boolean
  createdBy: number
  createdAt: string
  updatedAt: string
}

export interface Template extends TemplateSummary, MailContent {}

export interface TemplateUpdate extends MailContent {
  name: string
}

export interface TemplateCreate extends TemplateUpdate {
  isPublic: boolean
}
