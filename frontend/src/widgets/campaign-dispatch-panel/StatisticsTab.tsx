import styles from './CampaignDispatchPanel.module.css'
import {useCampaignStatistics} from "@/entities/campaigns";
import {StatCard} from "@/shared/ui/stat-card";
import {Notification} from "@/shared/ui/notification";
import {Button} from "@/shared/ui/buttons/blue-button";
import {Skeleton, SkeletonGroup, SkeletonStatCard} from "@/shared/ui/skeleton";
import {formatDateTime} from "@/shared/lib/format";
import {OpeningDynamicsBlock} from "./OpeningDynamicsBlock";

const share = (value: number, total: number) =>
  total > 0 ? `${Math.round((value / total) * 100)}% от отправленных` : 'Пока нет отправленных'

export const StatisticsTab = ({campaignId}: {campaignId: number}) => {
  const {data, isLoading, isError, refetch} = useCampaignStatistics(campaignId)

  if (isLoading) return (
    <SkeletonGroup label="Загружаем статистику…" className={styles.section}>
      <Skeleton width="45%" height={14} />
      <div className={styles.cards} aria-hidden="true">
        <SkeletonStatCard />
        <SkeletonStatCard />
        <SkeletonStatCard />
      </div>
      <Skeleton width="100%" height={64} variant="rect" />
    </SkeletonGroup>
  )

  if (isError || !data) return (
    <div className={styles.state}>
      <p>Не удалось загрузить статистику</p>
      <Button type="secondary" size="S" label="Повторить" onClick={() => refetch()}/>
    </div>
  )

  return (
    <div className={styles.section}>
      <p className={styles.meta}>
        {
          data.lastSyncedAt
            ? `Синхронизировано ${formatDateTime(data.lastSyncedAt)}`
            : 'Данные о просмотрах ещё не синхронизировались'
        }
      </p>

      <div className={styles.cards}>
        <StatCard label="Отправлено" value={data.sentMessages} hint="Принято почтовым сервером"/>
        <StatCard label="Открыли" value={data.uniqueOpenedMessages} hint={share(data.uniqueOpenedMessages, data.sentMessages)}/>
        <StatCard label="Перешли" value={data.uniqueClickedMessages} hint={share(data.uniqueClickedMessages, data.sentMessages)}/>
      </div>

      <OpeningDynamicsBlock campaignId={campaignId} showChart={false}/>

      <Notification
        type="info"
        text="Открытие считается по загрузке картинки-пикселя: её могут загрузить почтовые программы автоматически, поэтому это не доказательство прочтения. Переход по ссылке тоже засчитывается как открытие"
        fullWidth
      />
    </div>
  )
}
