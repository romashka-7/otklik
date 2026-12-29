import { useEffect, useRef, useState } from 'react'
import clsx from 'clsx'
import styles from './TitlePageBlock.module.css'
import {Button} from "@/shared/ui/buttons/blue-button";
import {Notification} from "@/shared/ui/notification";
import {ChevronRightIcon} from "@/shared/assets/icons";

interface TitlePageBlockProps {
  isError: boolean;
  isEmpty: boolean;
  handleCreateClick: () => void;
  buttonText: string;

  mainTitle: string;
  description: string;

  errorMessage: string;
  onRetry?: () => void;

  handleBack?: () => void;
  backLabel?: string;
}

export const TitlePageBlock = ({isError, handleBack, backLabel = 'Назад', buttonText, mainTitle, errorMessage, handleCreateClick, description, isEmpty, onRetry}: TitlePageBlockProps) => {
  const descriptionRef = useRef<HTMLParagraphElement>(null)
  const [expandedFor, setExpandedFor] = useState<string | null>(null)
  const [overflowFor, setOverflowFor] = useState<string | null>(null)
  const isExpanded = expandedFor === description
  const isOverflowing = Boolean(description) && overflowFor === description

  useEffect(() => {
    const element = descriptionRef.current
    if (!element || isExpanded) return

    const checkOverflow = () => {
      setOverflowFor(element.scrollHeight > element.clientHeight + 1 ? description : null)
    }

    const observer = new ResizeObserver(checkOverflow)
    observer.observe(element)
    return () => observer.disconnect()
  }, [description, isExpanded, isError])

  const showToggle = Boolean(description) && (isOverflowing || isExpanded)

  return (
    <>
      <section className={styles.projectsHeader}>
        <div className={styles.left}>
          {handleBack && (
            <Button type="plain" onClick={handleBack} aria-label={backLabel} className={styles.back}>
              <ChevronRightIcon aria-hidden="true" className={styles.chevronRight} />
            </Button>
          )}
          <div className={styles.text}>
            <h1>
              {mainTitle}
            </h1>
            {
              !isError && description && (
                <>
                  <p
                    ref={descriptionRef}
                    className={clsx(styles.description, isExpanded ? styles.descriptionExpanded : styles.descriptionClamped)}
                  >
                    {description}
                  </p>
                  {showToggle && (
                    <button
                      type="button"
                      className={styles.toggleDescription}
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedFor(isExpanded ? null : description)}
                    >
                      {isExpanded ? 'Свернуть' : 'Показать полностью'}
                    </button>
                  )}
                </>
              )
            }
          </div>
        </div>
        {
          !isEmpty && <Button
            type={'primary'}
            size={'M'}
            label={buttonText}
            onClick={handleCreateClick}
          />
        }
      </section>
      {
        isError && <>
          <Notification
            type={'alert'}
            text={errorMessage}
            className={styles.notifError}
          />
          <Button
            type={'secondary'}
            size={'S'}
            label={'Повторить'}
            onClick={onRetry ?? handleCreateClick}
          />
        </>
      }
    </>
  )
}
