import { Skeleton, SkeletonGroup } from '@/shared/ui/skeleton'
import editorStyles from './MailEditor.module.css'
import styles from './MailEditorSkeleton.module.css'

interface MailEditorSkeletonProps {
  label?: string
  withSettings?: boolean
}

export function MailEditorSkeleton({
  label = 'Загрузка редактора…',
  withSettings = false,
}: MailEditorSkeletonProps) {
  return (
    <SkeletonGroup
      label={label}
      className={withSettings ? editorStyles.editorWithSettings : editorStyles.editor}
    >
      <div className={editorStyles.headerWrapper} aria-hidden="true">
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <Skeleton width={36} height={36} variant="circle" />
            <div className={styles.headerTitles}>
              <Skeleton width="180px" height={12} />
              <Skeleton width="260px" height={18} />
            </div>
          </div>
          <div className={styles.headerActions}>
            <Skeleton width={156} height={34} variant="pill" />
            <Skeleton width={120} height={36} variant="rect" />
            <Skeleton width={140} height={36} variant="pill" />
            <Skeleton width={160} height={36} variant="pill" />
          </div>
        </div>
      </div>

      {withSettings && (
        <div className={styles.settingsBar} aria-hidden="true">
          <div className={styles.settingItem}>
            <Skeleton width={84} height={14} />
            <Skeleton width="100%" height={40} variant="rect" />
          </div>
          <div className={styles.settingItem}>
            <Skeleton width={116} height={14} />
            <Skeleton width="100%" height={40} variant="rect" />
          </div>
          <Skeleton width={180} height={36} variant="pill" />
        </div>
      )}

      <div className={editorStyles.workspace} aria-hidden="true">
        <aside className={editorStyles.panel}>
          <div className={editorStyles.interfaceBlock}>
            <Skeleton width={76} height={20} />
            <div className={styles.blocksGrid}>
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} width="100%" height={68} variant="rect" />
              ))}
            </div>
          </div>
          <div className={editorStyles.interfaceBlock}>
            <Skeleton width={120} height={20} />
            <div className={styles.variablesList}>
              <div className={styles.variableRow}>
                <Skeleton width={72} height={26} variant="pill" />
                <Skeleton width={96} height={14} />
              </div>
              <div className={styles.variableRow}>
                <Skeleton width={88} height={26} variant="pill" />
                <Skeleton width={112} height={14} />
              </div>
              <div className={styles.variableRow}>
                <Skeleton width={76} height={26} variant="pill" />
                <Skeleton width={128} height={14} />
              </div>
            </div>
          </div>
        </aside>

        <div className={editorStyles.canvasContainer}>
          <div className={styles.letterCard}>
            <Skeleton width="58%" height={28} />
            <Skeleton width="96%" height={16} />
            <Skeleton width="90%" height={16} />
            <Skeleton width="78%" height={16} />
            <Skeleton width="100%" height={180} variant="rect" />
            <Skeleton width="92%" height={16} />
            <Skeleton width="66%" height={16} />
            <Skeleton width={168} height={42} variant="pill" />
          </div>
        </div>

        <aside className={editorStyles.propertiesPanel}>
          <div className={styles.propertiesList}>
            <Skeleton width={104} height={20} />
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className={styles.propertyField}>
                <Skeleton width={110} height={14} />
                <Skeleton width="100%" height={40} variant="rect" />
              </div>
            ))}
          </div>
        </aside>
      </div>
    </SkeletonGroup>
  )
}
