import styles from './PreviewList.module.css'
import {useEffect, useState} from "react";
import {getRejectionLabel, isPreviewGone, PAGE_SIZE, usePreviewItems} from "@/entities/recipients";
import {NavMenuButtons} from "@/shared/ui/nav-menu";
import {Pagination} from "@/shared/ui/pagination";
import {Button} from "@/shared/ui/buttons/blue-button";
import {SkeletonGroup, SkeletonRows, type SkeletonRowConfig} from "@/shared/ui/skeleton";

const PREVIEW_SKELETON_ROWS: readonly SkeletonRowConfig[] = [
  {primaryWidth: '52%', secondaryWidth: '38%'},
  {primaryWidth: '64%', secondaryWidth: '46%'},
  {primaryWidth: '48%', secondaryWidth: '34%'},
  {primaryWidth: '58%', secondaryWidth: '42%'},
  {primaryWidth: '54%', secondaryWidth: '40%'},
]

interface PreviewListProps {
  campaignId: number
  previewId: string
  acceptedCount: number
  rejectedCount: number
  onExpired: () => void
}

const ACCEPTED = 'Получат письмо'
const REJECTED = 'Исключены'

export const PreviewList = ({campaignId, previewId, acceptedCount, rejectedCount, onExpired}: PreviewListProps) => {
  const [tab, setTab] = useState(ACCEPTED)
  const [page, setPage] = useState(0)
  const kind = tab === REJECTED ? 'rejected' : 'accepted'
  const total = kind === 'accepted' ? acceptedCount : rejectedCount

  const {data, isLoading, error, refetch, isPlaceholderData} = usePreviewItems(campaignId, previewId, kind, page)
  const gone = isPreviewGone(error)

  useEffect(() => {
    if (gone) onExpired()
  }, [gone, onExpired])

  const renderBody = () => {
    if (total === 0) {
      const message = kind === 'rejected'
        ? 'Исключённых нет'
        : rejectedCount > 0 ? 'Все найденные адресаты исключены' : 'Адресаты не найдены'
      return <p className={styles.state}>{message}</p>
    }
    if (isLoading) return (
      <SkeletonGroup label="Загружаем список…">
        <SkeletonRows rows={PREVIEW_SKELETON_ROWS} />
      </SkeletonGroup>
    )
    if (error && !gone) return (
      <div className={styles.state}>
        <p>Не удалось загрузить список</p>
        <Button type="secondary" size="S" label="Повторить" onClick={() => refetch()}/>
      </div>
    )
    if (!data) return null

    return (
      <>
        <ul className={styles.list} data-stale={isPlaceholderData || undefined}>
          {
            data.items.map((item, index) => (
              <li
                key={item.employeeId != null ? `e-${item.employeeId}` : `m-${item.email ?? index}`}
                className={styles.row}
              >
                {
                  'fullName' in item
                    ? <>
                        <span className={styles.name}>{item.fullName}</span>
                        <span className={styles.meta}>{item.email}</span>
                      </>
                    : <>
                        <span className={styles.name}>
                          {item.employeeId != null ? `Сотрудник ID ${item.employeeId}` : (item.email ?? 'Адрес недоступен')}
                        </span>
                        <span className={styles.meta}>{getRejectionLabel(item.code, item.message)}</span>
                      </>
                }
              </li>
            ))
          }
        </ul>
        {
          data.totalElements > PAGE_SIZE &&
          <Pagination
            page={page}
            size={PAGE_SIZE}
            total={data.totalElements}
            onChange={setPage}
            disabled={isPlaceholderData}
          />
        }
      </>
    )
  }

  return (
    <section className={styles.main}>
      <div className={styles.tabs}>
        <NavMenuButtons
          state={tab}
          setState={(value) => {
            setTab(value)
            setPage(0)
          }}
          options={[
            {name: ACCEPTED, count: acceptedCount},
            {name: REJECTED, count: rejectedCount},
          ]}
        />
      </div>
      {renderBody()}
    </section>
  )
}
