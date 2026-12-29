import styles from './DispatchProgress.module.css'
import clsx from "clsx";
import type {Dispatch} from "../../model/types";

interface DispatchProgressProps {
  dispatch: Dispatch
}

const SEGMENTS = [
  {key: 'sent', label: 'Отправлено'},
  {key: 'sending', label: 'Отправляется'},
  {key: 'failed', label: 'Ошибка'},
  {key: 'unknown', label: 'Неизвестно'},
  {key: 'cancelled', label: 'Отменено'},
] as const

export const DispatchProgress = ({dispatch}: DispatchProgressProps) => {
  const {total} = dispatch
  const scheduled = dispatch.scheduled ?? 0
  const cancelled = dispatch.cancelled ?? 0
  const processed = dispatch.sent + dispatch.failed + dispatch.unknown + cancelled
  const counts = {
    sent: dispatch.sent,
    sending: dispatch.sending,
    scheduled,
    queued: dispatch.queued,
    failed: dispatch.failed,
    unknown: dispatch.unknown,
    cancelled,
  }
  const showScheduled = scheduled > 0 || dispatch.status === 'SCHEDULED'
  const showCancelled = cancelled > 0
    || dispatch.status === 'CANCELLED'
    || dispatch.status === 'PARTIALLY_CANCELLED'
    || dispatch.status === 'CANCELLING'

  const legend = [
    {key: 'sent', label: 'Отправлено'},
    {key: 'sending', label: 'Отправляется'},
    ...(showScheduled ? [{key: 'scheduled', label: 'Запланировано'} as const] : []),
    {key: 'queued', label: 'В очереди'},
    {key: 'failed', label: 'Ошибка'},
    {key: 'unknown', label: 'Неизвестно'},
    ...(showCancelled ? [{key: 'cancelled', label: 'Отменено'} as const] : []),
  ] as const

  const percent = (value: number) => (total > 0 ? (value / total) * 100 : 0)

  return (
    <div className={styles.main}>
      <h3 className={styles.title}>Обработано {processed} из {total}</h3>

      <div
        className={styles.bar}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={processed}
        aria-label="Прогресс отправки"
      >
        {
          SEGMENTS.map(({key}) => (
            <span key={key} className={clsx(styles.segment, styles[key])} style={{width: `${percent(counts[key])}%`}}/>
          ))
        }
      </div>

      <ul className={styles.legend}>
        {
          legend.map(({key, label}) => (
            <li key={key} className={styles.legendItem}>
              <span className={clsx(styles.dot, styles[key])} aria-hidden="true"/>
              {label} · {counts[key]}
            </li>
          ))
        }
      </ul>
    </div>
  )
}
