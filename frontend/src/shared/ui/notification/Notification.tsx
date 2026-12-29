import styles from './Notification.module.css'
import {AlertIcon} from '@/shared/assets/icons'
import {CheckIcon} from '@/shared/assets/icons'
import {InfoIcon} from '@/shared/assets/icons'
import clsx from "clsx";

type NotificationType = 'alert' | 'check' | 'info'

interface NotificationProps {
  type: NotificationType
  text: string
  className?: string
  fullWidth?: boolean
}

const getIcon = (type: NotificationType) => {
  switch (type) {
    case 'alert':
      return <AlertIcon className={styles[type]}/>;
    case 'check':
      return <CheckIcon className={styles[type]}/>;
    case 'info':
      return <InfoIcon className={styles[type]}/>;
    default:
      return null;
  }
};

export const Notification = ({type, text, className, fullWidth}: NotificationProps) => {
  return (
    <div className={clsx(styles.notifBody, styles[type], className, fullWidth && styles.fullWidth)}>
      {getIcon(type)}
      <p>
        {text}
      </p>
    </div>
  )
}
