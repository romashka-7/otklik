import styles from './LoginBlock.module.css'
import {InputLabel} from "@/shared/ui/fields/input-label";
import {useState} from "react";
import {Button} from "@/shared/ui/buttons/blue-button";
import {ROUTES} from "@/shared/config";
import {useLocation, useNavigate} from "react-router";
import {useLogin} from "@/entities/session/api/query.ts";
import type { Location } from 'react-router'
import {ApiError} from "@/shared/api";

export const LoginBlock = () => {

  const [login, setLogin] = useState<string>('')
  const [password, setPassword] = useState<string>('')

  const navigate = useNavigate();
  const location = useLocation()
  const from = (location.state as { from?: Location } | null)?.from?.pathname ?? ROUTES.PROJECTS.BASE

  const { mutate, isPending, error } = useLogin()

  const errorText = error instanceof ApiError && error.status === 401
    ? 'Неверный логин или пароль'
    : error?.message

  const handleLogin = () => {
    mutate(
      {login, password},
      {onSuccess: () => navigate(from, {replace: true})}
    )
  }

  return (
    <div className={styles.main}>
      <h1>Вход</h1>
      <InputLabel
        value={login}
        onChange={(e) => setLogin(e.target.value)}
        label={'Логин'}
        placeholder={'Введите логин'}
        type={'Input'}
        fullWidth
      />
      <InputLabel
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        label={'Пароль'}
        placeholder={'Введите пароль'}
        type={'Input'}
        error={errorText}
        inputType={'password'}
        fullWidth
      />
      <Button
        type={"primary"}
        label={isPending ? 'Вход...' :'Вход'}
        disabled={isPending}
        size={'M'}
        onClick={handleLogin}
      />
    </div>
  )
}
