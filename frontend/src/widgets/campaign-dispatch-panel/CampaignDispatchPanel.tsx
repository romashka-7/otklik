import styles from './CampaignDispatchPanel.module.css'
import {useEffect, useState} from "react";
import {useQueryClient} from "@tanstack/react-query";
import {campaignsKeys, type Campaign} from "@/entities/campaigns";
import {
  DispatchProgress,
  getDispatchStatusColor,
  getDispatchStatusLabel,
  getScheduleModeLabel,
  isDispatchActive,
  isDispatchCancellable,
  useDispatch,
} from "@/entities/dispatch";
import {CancelCampaignModal} from "@/features/launch-campaign";
import {ApiError} from "@/shared/api";
import {Modal} from "@/shared/ui/modal";
import {NavMenuButtons} from "@/shared/ui/nav-menu";
import {Badge} from "@/shared/ui/badges";
import {Button} from "@/shared/ui/buttons/blue-button";
import {Notification} from "@/shared/ui/notification";
import {Skeleton, SkeletonGroup} from "@/shared/ui/skeleton";
import {formatDateTime} from "@/shared/lib/format";
import {StatisticsTab} from "./StatisticsTab";
import {RemindersTab} from "./RemindersTab";

interface CampaignDispatchPanelProps {
  campaign: Campaign
  dispatchId?: string
  startedAt?: string
  onClose: () => void
  initialTab?: 'Отправка' | 'Статистика' | 'Напоминания'
  onRelaunch?: () => void
  isRelaunching?: boolean
}

const TAB_DISPATCH = 'Отправка'
const TAB_STATISTICS = 'Статистика'
const TAB_REMINDERS = 'Напоминания'

export const CampaignDispatchPanel = (props: CampaignDispatchPanelProps) => {
  const {campaign, dispatchId, startedAt, onClose, initialTab = TAB_DISPATCH, onRelaunch, isRelaunching = false} = props
  const hasDispatch = Boolean(dispatchId)
  const [tab, setTab] = useState<string>(hasDispatch ? initialTab : (initialTab === TAB_DISPATCH ? TAB_STATISTICS : initialTab))
  const activeTab = !hasDispatch && tab === TAB_DISPATCH ? TAB_STATISTICS : tab
  const [isCancelOpen, setIsCancelOpen] = useState(false)
  const {data, isLoading, error, refetch} = useDispatch(dispatchId)
  const isActive = hasDispatch ? (data ? isDispatchActive(data.status) : true) : false
  const effectiveStatus = data?.status ?? campaign.status
  const canRelaunch = Boolean(onRelaunch) && (
    effectiveStatus === 'COMPLETED'
    || effectiveStatus === 'SENT'
    || effectiveStatus === 'FAILED'
    || effectiveStatus === 'CANCELLED'
    || effectiveStatus === 'PARTIALLY_CANCELLED'
  )
  const canCancel =
    (activeTab === TAB_DISPATCH && Boolean(data && isDispatchCancellable(data.status)))
    || (!hasDispatch && (campaign.status === 'SCHEDULED' || campaign.status === 'QUEUED' || campaign.status === 'SENDING'))

  const queryClient = useQueryClient()
  const status = data?.status
  useEffect(() => {
    if (hasDispatch && status && !isDispatchActive(status)) {
      void queryClient.invalidateQueries({queryKey: campaignsKeys.all})
    }
  }, [hasDispatch, status, queryClient])

  const renderDispatch = () => {
    if (isLoading) return (
      <SkeletonGroup label="Загружаем состояние отправки…" className={styles.section}>
        <div className={styles.status} aria-hidden="true">
          <Skeleton width={108} height={24} variant="pill" />
          <Skeleton width={180} height={14} />
        </div>
        <div className={styles.skeletonProgress} aria-hidden="true">
          <Skeleton width={160} height={14} />
          <Skeleton width="100%" height={10} variant="pill" />
          <div className={styles.skeletonLegend}>
            <Skeleton width={88} height={14} variant="pill" />
            <Skeleton width={96} height={14} variant="pill" />
            <Skeleton width={80} height={14} variant="pill" />
            <Skeleton width={76} height={14} variant="pill" />
          </div>
        </div>
        <Skeleton width="100%" height={56} variant="rect" />
      </SkeletonGroup>
    )

    if (error || !data) return (
      <div className={styles.state}>
        {
          error instanceof ApiError && error.status === 404
            ? <p>Запуск не найден. Возможно, данные о нём уже удалены</p>
            : <>
                <p>Не удалось загрузить состояние отправки</p>
                <Button type="secondary" size="S" label="Повторить" onClick={() => refetch()}/>
              </>
        }
      </div>
    )

    return (
      <div className={styles.section}>
        <div className={styles.status}>
          <Badge color={getDispatchStatusColor(data.status)} text={getDispatchStatusLabel(data.status)}/>
          {data.scheduleMode && (
            <Badge color="gray" text={getScheduleModeLabel(data.scheduleMode)!}/>
          )}
          {
            data.scheduledAt
              ? (
                <p className={styles.meta}>
                  {data.scheduleMode === 'ACTIVITY' || data.scheduleMode === 'RECIPIENT_TZ'
                    ? `Ближайшая отправка ${formatDateTime(data.scheduledAt)}`
                    : `Запланировано на ${formatDateTime(data.scheduledAt)}`}
                </p>
              )
              : startedAt && <p className={styles.meta}>Запущено {formatDateTime(startedAt)}</p>
          }
        </div>
        {data.estimatedFinishAt && (
          <p className={styles.meta}>Ожидаемое завершение: {formatDateTime(data.estimatedFinishAt)}</p>
        )}

        <DispatchProgress dispatch={data}/>

        {
          data.status === 'SCHEDULED' &&
          <Notification
            type="info"
            text="Рассылка запланирована и начнётся автоматически в указанное время. До этого момента её можно отменить."
            fullWidth
          />
        }
        {
          (data.status === 'CANCELLED' || data.status === 'PARTIALLY_CANCELLED') &&
          <Notification type="info" text="Отправка рассылки была отменена" fullWidth/>
        }

        {
          data.status === 'FAILED' &&
          <Notification type="alert" text="Запуск завершился с ошибкой. Часть писем не отправлена" fullWidth/>
        }
        {
          data.unknown > 0 &&
          <Notification
            type="alert"
            text="Результат части писем неизвестен. Не отправляйте их повторно, пока не выясните, дошли ли они"
            fullWidth
          />
        }
        <Notification
          type="info"
          text="«Отправлено» — письмо принято почтовым сервером. Это не гарантирует доставку"
          fullWidth
        />
      </div>
    )
  }

  return (
    <Modal onClose={onClose} variant="drawer" labelledBy="dispatch-panel-title">
      <Modal.DrawerHeader
        eyebrow={campaign.name}
        title={hasDispatch ? 'Рассылка' : 'Статистика'}
        titleId="dispatch-panel-title"
        onClose={onClose}
      />
      <Modal.DrawerTabs>
        <NavMenuButtons
          state={activeTab}
          setState={setTab}
          options={
            hasDispatch
              ? [{name: TAB_DISPATCH}, {name: TAB_STATISTICS}, {name: TAB_REMINDERS}]
              : [{name: TAB_STATISTICS}, {name: TAB_REMINDERS}]
          }
        />
      </Modal.DrawerTabs>
      <Modal.Body>
        {activeTab === TAB_DISPATCH && renderDispatch()}
        {activeTab === TAB_STATISTICS && <StatisticsTab campaignId={campaign.id}/>}
        {activeTab === TAB_REMINDERS && (
          <RemindersTab
            projectId={campaign.projectId}
            campaignId={campaign.id}
            campaignSubject={campaign.subject}
            campaignSendMode={campaign.sendMode}
            onClose={onClose}
          />
        )}
      </Modal.Body>
      <Modal.Footer>
        <p className={styles.note}>
          {
            activeTab === TAB_STATISTICS
              ? 'Обновляется раз в 30 секунд'
              : activeTab === TAB_REMINDERS
                ? 'Серия напоминаний кампании'
                : isActive ? 'Обновляется автоматически' : 'Обработка завершена'
          }
        </p>
        {
          canCancel &&
          <Button type="secondary" size="M" label="Отменить рассылку" onClick={() => setIsCancelOpen(true)}/>
        }
        {
          canRelaunch &&
          <Button
            type="primary"
            size="M"
            label={isRelaunching ? 'Готовим…' : 'Запустить повторно'}
            disabled={isRelaunching}
            onClick={onRelaunch}
          />
        }
        <Button type="secondary" size="M" label="Закрыть" onClick={onClose}/>
      </Modal.Footer>
      {
        isCancelOpen &&
        <CancelCampaignModal
          campaignId={campaign.id}
          campaignName={campaign.name}
          onClose={() => setIsCancelOpen(false)}
        />
      }
    </Modal>
  )
}
