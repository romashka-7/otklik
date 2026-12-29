import styles from './RecipientsPreview.module.css'
import {getRejectionLabel, type RecipientPreview} from "@/entities/recipients";
import {ClockIcon, RefreshIcon} from "@/shared/assets/icons";
import {Button} from "@/shared/ui/buttons/blue-button";
import {Notification} from "@/shared/ui/notification";
import {StatCard} from "@/shared/ui/stat-card";
import {Skeleton, SkeletonGroup, SkeletonRows, SkeletonStatCard, type SkeletonRowConfig} from "@/shared/ui/skeleton";
import {formatDateTime, formatTime} from "@/shared/lib/format";
import {getPreviewErrorMessage} from "../lib/previewErrorMessage";
import {PreviewList} from "./PreviewList";

interface RecipientsPreviewProps {
  campaignId: number
  preview: RecipientPreview | undefined
  isCalculating: boolean
  error: unknown
  isExpired: boolean
  isOutdated: boolean
  onRecalculate: () => void
  onExpired: () => void
}

const RECIPIENTS_PREVIEW_ROWS: readonly SkeletonRowConfig[] = [
  {primaryWidth: '52%', secondaryWidth: '40%'},
  {primaryWidth: '64%', secondaryWidth: '48%'},
  {primaryWidth: '46%', secondaryWidth: '36%'},
  {primaryWidth: '58%', secondaryWidth: '44%'},
  {primaryWidth: '50%', secondaryWidth: '42%'},
]

export const RecipientsPreview = (props: RecipientsPreviewProps) => {
  const {campaignId, preview, isCalculating, error, isExpired, isOutdated, onRecalculate, onExpired} = props

  const renderContent = () => {
    if (isCalculating) return (
      <SkeletonGroup label="Рассчитываем состав…" className={styles.skeletonWrap}>
        <div className={styles.cards} aria-hidden="true">
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
        </div>
        <div className={styles.skeletonTabs} aria-hidden="true">
          <Skeleton width={132} height={24} variant="pill" />
          <Skeleton width={104} height={24} variant="pill" />
        </div>
        <SkeletonRows bordered rows={RECIPIENTS_PREVIEW_ROWS} />
      </SkeletonGroup>
    )
    if (error) return <Notification type="alert" text={getPreviewErrorMessage(error)} fullWidth/>
    if (!preview) return null

    if (isExpired) return (
      <>
        <Notification type="alert" text="Результат расчёта устарел. Выполните расчёт заново" fullWidth/>
        <div className={styles.expired}>
          <RefreshIcon className={styles.expiredIcon} aria-hidden="true"/>
          <h3>Данные расчёта больше недоступны</h3>
          <p>Списки адресатов хранятся ограниченное время. Пересчитайте, чтобы увидеть актуальный состав.</p>
          <Button type="primary" size="M" label="Пересчитать" onClick={onRecalculate}/>
        </div>
      </>
    )

    return (
      <>
        {
          isOutdated &&
          <Notification
            type="alert"
            text="Выбор адресатов изменился после расчёта. Пересчитайте, чтобы увидеть актуальный состав"
            fullWidth
          />
        }

        <div className={styles.cards}>
          <StatCard label="Получат письмо" value={preview.acceptedCount} hint="Допустимые адресаты"/>
          <StatCard label="Исключены" value={preview.rejectedCount} hint="Не получат письмо" tone="danger"/>
          <StatCard label="Всего найдено" value={preview.candidateCount} hint="После удаления дублей"/>
        </div>

        {
          preview.rejectionSummary.length > 0 &&
          <section className={styles.reasons}>
            <h3 className={styles.subtitle}>Причины исключения</h3>
            <ul>
              {
                preview.rejectionSummary.map(({code, count}) => (
                  <li key={code} className={styles.reason}>
                    <span>{getRejectionLabel(code)}</span>
                    <span>{count}</span>
                  </li>
                ))
              }
            </ul>
          </section>
        }

        <PreviewList
          key={preview.previewId}
          campaignId={campaignId}
          previewId={preview.previewId}
          acceptedCount={preview.acceptedCount}
          rejectedCount={preview.rejectedCount}
          onExpired={onExpired}
        />
      </>
    )
  }

  return (
    <div className={styles.main}>
      <div className={styles.header}>
        <ClockIcon className={styles.clock} aria-hidden="true"/>
        <p>
          {
            preview && !isCalculating
              ? `Рассчитано ${formatDateTime(preview.calculatedAt)} · результат доступен до ${formatTime(preview.expiresAt)}`
              : 'Расчёт состава рассылки'
          }
        </p>
        <Button
          type="plain"
          className={styles.recalculate}
          label="Пересчитать"
          disabled={isCalculating}
          onClick={onRecalculate}
        />
      </div>
      {renderContent()}
    </div>
  )
}
