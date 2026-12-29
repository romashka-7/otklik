import styles from './LoginPage.module.css'
import { BigPlusIcon } from '@/shared/assets/svg'
import {LoginBlock} from "@/features/login-block";

export const LoginPage = () => {
  return (
    <div className={styles.main}>
      <div className={styles.leftPlate}>
        <BigPlusIcon/>
        <h1>
          Отклик
        </h1>
        <p>
          Сервис корпоративных рассылок и напоминаний
        </p>
      </div>
      <div className={styles.rightPlate}>
        <LoginBlock/>
      </div>
    </div>
  )
}
