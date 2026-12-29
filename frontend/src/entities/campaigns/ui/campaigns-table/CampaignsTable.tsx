import styles from './CampaignsTable.module.css'
import type {Campaign, CampaignStatus, SendMode} from "@/entities/campaigns/model/types.ts";
import clsx from "clsx";
import {Badge} from "@/shared/ui/badges";
import { MoreVerticalIcon, EditIcon, UsersIcon, SendIcon, ChartIcon, CloseIcon, RefreshIcon, ClockIcon } from "@/shared/assets/icons";
import {getCampaignStatusColor, getCampaignStatusLabel, getSendModeLabel} from "@/entities/campaigns/lib/labels";
import {generatePath, Link, useNavigate} from "react-router";
import {ROUTES} from "@/shared/config";
import {ApiError} from "@/shared/api";
import {Notification} from "@/shared/ui/notification";
import {PopupMenu} from "@/shared/ui/tooltip";
import {CancelCampaignModal, useRelaunchCampaign} from "@/features/launch-campaign";
import {DeleteCampaignModal} from "./DeleteCampaignModal";
import {CampaignSendWizard} from "@/widgets/campaign-send-wizard";
import {CampaignDispatchPanel} from "@/widgets/campaign-dispatch-panel";
import {getLastDispatch} from "@/entities/dispatch";
import {useState} from "react";

interface CampaignsTableProps {
  campaigns: Campaign[];
  sortOrder?: 'desc' | 'asc';
  onToggleSort?: () => void;
}

const dateFormat = new Intl.DateTimeFormat('ru-RU')

const isRelaunchableStatus = (status: CampaignStatus) =>
  status === 'CANCELLED'
  || status === 'PARTIALLY_CANCELLED'
  || status === 'FAILED'
  || status === 'SENT'
  || status === 'COMPLETED'

export const CampaignsTable = ({campaigns, sortOrder = 'desc', onToggleSort}: CampaignsTableProps) => {

  const [panel, setPanel] = useState<Panel | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Campaign | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Campaign | null>(null)
  const relaunch = useRelaunchCampaign()
  const panelCampaign = campaigns.find(c => c.id === panel?.campaignId) ?? panel?.campaign

  const handleRelaunch = (campaignId: number) => {
    if (relaunch.isPending) return
    relaunch.mutate(campaignId, {
      onSuccess: (created) => setPanel({kind: 'wizard', campaignId: created.id, campaign: created}),
    })
  }

  const openDispatch = (
    campaignId: number,
    tab?: 'Отправка' | 'Статистика' | 'Напоминания',
    fallbackDispatchId?: string,
    campaign?: Campaign,
  ) => {
    const last = getLastDispatch(campaignId)
    if (last) {
      setPanel({kind: 'dispatch', campaignId, dispatchId: last.dispatchId, startedAt: last.startedAt, tab, campaign})
    } else if (fallbackDispatchId) {
      setPanel({
        kind: 'dispatch',
        campaignId,
        dispatchId: fallbackDispatchId,
        startedAt: new Date().toISOString(),
        tab,
        campaign,
      })
    } else {
      setPanel({kind: 'dispatch', campaignId, tab: tab ?? 'Статистика', campaign})
    }
  }

  return (
    <div className={styles.main}>
      {
        relaunch.error &&
        <Notification
          type="alert"
          text={relaunch.error instanceof ApiError ? relaunch.error.message : 'Не удалось подготовить повторный запуск'}
          fullWidth
        />
      }
      <div className={clsx(
        styles.grid,
        styles.header
      )}>
        <p>Название</p>
        <p>Тема письма</p>
        <p>Режим</p>
        <p>Статус</p>
        {onToggleSort ? (
          <button
            type="button"
            className={styles.sortButton}
            onClick={onToggleSort}
            aria-label="Сортировать по дате обновления"
          >
            Обновлено {sortOrder === 'desc' ? '↓' : '↑'}
          </button>
        ) : (
          <p>Обновлено</p>
        )}
      </div>
      <div className={styles.campaignsList}>
        {
          campaigns.map((campaign: Campaign) => (
            <CampaignRow
              key={campaign.id}
              id={campaign.id}
              projectId={campaign.projectId}
              name={campaign.name}
              subject={campaign.subject}
              sendMode={campaign.sendMode}
              status={campaign.status}
              updatedAt={campaign.updatedAt}
              onSend={(id) => setPanel({kind: 'wizard', campaignId: id, campaign})}
              onOpenDispatch={(id) => openDispatch(id, 'Статистика', undefined, campaign)}
              onOpenReminders={(id) => openDispatch(id, 'Напоминания', undefined, campaign)}
              onCancel={() => setCancelTarget(campaign)}
              onDelete={() => setDeleteTarget(campaign)}
              onRelaunch={() => handleRelaunch(campaign.id)}
              isRelaunching={relaunch.isPending}
            />
          ))
        }
      </div>

      {
        panel?.kind === 'wizard' && panelCampaign &&
        <CampaignSendWizard
          campaign={panelCampaign}
          onClose={() => setPanel(null)}
          onLaunched={(dispatchId) => openDispatch(panelCampaign.id, 'Отправка', dispatchId, panelCampaign)}
        />
      }
      {
        panel?.kind === 'dispatch' && panelCampaign &&
        <CampaignDispatchPanel
          key={`${panel.campaignId}:${panel.dispatchId ?? 'stats'}`}
          campaign={panelCampaign}
          dispatchId={panel.dispatchId}
          startedAt={panel.startedAt}
          initialTab={panel.tab}
          onRelaunch={() => handleRelaunch(panelCampaign.id)}
          isRelaunching={relaunch.isPending}
          onClose={() => setPanel(null)}
        />
      }
      {
        cancelTarget &&
        <CancelCampaignModal
          campaignId={cancelTarget.id}
          campaignName={cancelTarget.name}
          onClose={() => setCancelTarget(null)}
        />
      }
      {
        deleteTarget &&
        <DeleteCampaignModal
          campaign={deleteTarget}
          onClose={() => setDeleteTarget(null)}
        />
      }
    </div>
  )
}

type Panel =
  | {kind: 'wizard', campaignId: number, campaign?: Campaign}
  | {kind: 'dispatch', campaignId: number, dispatchId?: string, startedAt?: string, tab?: 'Отправка' | 'Статистика' | 'Напоминания', campaign?: Campaign}

interface CampaignRowProps {
  id: number;
  projectId: number
  name: string,
  subject: string,
  sendMode: SendMode,
  status: CampaignStatus,
  updatedAt: string,
  onSend: (campaignId: number) => void
  onOpenDispatch: (campaignId: number) => void
  onOpenReminders: (campaignId: number) => void
  onCancel: () => void
  onDelete: () => void
  onRelaunch: () => void
  isRelaunching: boolean
}

export const CampaignRow = ({
  id, projectId, name, status, updatedAt, subject, sendMode, onSend, onOpenDispatch, onOpenReminders, onCancel, onDelete, onRelaunch, isRelaunching,
}: CampaignRowProps) => {

  const navigate = useNavigate();
  const isDraft = status === 'DRAFT'
  const canCancel = status === 'SCHEDULED' || status === 'QUEUED' || status === 'SENDING'
  const hasActiveDispatch = canCancel || status === 'CANCELLING'
  const canRelaunch = isRelaunchableStatus(status)
  const editorPath = generatePath(ROUTES.PROJECTS.CAMPAIGNS.EDITOR, {
    projectId: String(projectId),
    campaignId: String(id),
  })

  return (
    <div
      className={clsx(styles.grid, styles.campaignRow, isDraft && styles.editableRow)}
      onClick={isDraft ? () => navigate(editorPath) : undefined}
    >
      {isDraft ? (
        <Link className={styles.name} to={editorPath} title={name} onClick={(event) => event.stopPropagation()}>{name}</Link>
      ) : <p className={styles.name} title={name}>{name}</p>}
      <p className={styles.subject} title={subject || undefined}>
        {subject}
      </p>
      <div className={styles.mode}><Badge color="gray" text={getSendModeLabel(sendMode)} /></div>
      <div className={styles.status}><Badge color={getCampaignStatusColor(status)} text={getCampaignStatusLabel(status)} /></div>
      <p className={styles.updatedAt}>
        {Number.isNaN(Date.parse(updatedAt)) ? updatedAt : dateFormat.format(new Date(updatedAt))}
      </p>
      <PopupMenu triggerClassName={styles.menu} triggerLabel={`Действия рассылки «${name}»`} trigger={
        <MoreVerticalIcon/>
      }>
        <PopupMenu.Row
          name={'Редактировать письмо'}
          disabled={!isDraft}
          onClick={() => navigate(editorPath)}
          icon={<EditIcon/>}
        />
        <PopupMenu.Row
          name={'Адресаты'}
          disabled={!isDraft}
          onClick={() => onSend(id)}
          icon={<UsersIcon/>}
        />
        {
          canRelaunch
            ? <PopupMenu.Row
                name={'Запустить повторно'}
                disabled={isRelaunching}
                onClick={onRelaunch}
                icon={<RefreshIcon/>}
              />
            : <PopupMenu.Row
                name={'Запустить рассылку'}
                disabled={!isDraft}
                onClick={() => onSend(id)}
                icon={<SendIcon/>}
              />
        }
        <PopupMenu.Row
          name={'Отменить рассылку'}
          disabled={!canCancel}
          onClick={onCancel}
          icon={<CloseIcon/>}
        />
        <PopupMenu.Row
          name={'Статистика'}
          disabled={isDraft}
          onClick={() => onOpenDispatch(id)}
          icon={<ChartIcon/>}
        />
        <PopupMenu.Row
          name={'Напоминания и серия'}
          disabled={isDraft}
          onClick={() => onOpenReminders(id)}
          icon={<ClockIcon/>}
        />
        <PopupMenu.Row
          name={'Удалить рассылку'}
          disabled={hasActiveDispatch}
          onClick={onDelete}
          icon={<CloseIcon/>}
        />
      </PopupMenu>
    </div>
  )
}
