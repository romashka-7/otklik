import {Modal} from "@/shared/ui/modal";
import {InputLabel} from "@/shared/ui/fields/input-label";
import {useId, useRef, useState} from "react";
import {ButtonsBlockDown} from "@/shared/ui/fields/buttons-block-down";
import {useTestMail, useTestMessage} from "@/entities/campaigns";
import {PAGE_SIZE, recipientsApi, useEmployees, type Employee} from "@/entities/recipients";
import {useDebouncedValue} from "@/shared/lib/use-debounce";
import {formatDateTime} from "@/shared/lib/format";
import {Button} from "@/shared/ui/buttons/blue-button";
import {Badge} from "@/shared/ui/badges";
import {Select} from "@/shared/ui/fields/select";
import {Pagination} from "@/shared/ui/pagination";
import {Notification} from "@/shared/ui/notification";
import {ApiError} from "@/shared/api";
import styles from './CreateTestMessageModal.module.css'

interface CreateTestMessageModalProps {
  onClose: () => void
  projectId: number
  campaignId: number
  /** Сохраняет текущее содержимое редактора (PUT). Бэкенд отправляет тест по сохранённой версии */
  saveDraft?: () => Promise<unknown>
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_SEARCH_LENGTH = 100
const EMPLOYEE_CHECK_PAGE_SIZE = 100

const hasControlChars = (value: string) =>
  [...value].some((ch) => {
    const code = ch.charCodeAt(0)
    return code < 32 || code === 127
  })

const TEST_STATUS_LABELS: Record<string, string> = {
  QUEUED: 'В очереди',
  SENDING: 'Отправляется',
  SENT: 'Отправлено',
  FAILED: 'Ошибка',
}

const findAllowedProjectEmail = async (projectId: number, email: string): Promise<string | null> => {
  const normalized = email.toLowerCase()
  const q = email.slice(0, MAX_SEARCH_LENGTH)
  let page = 0

  while (true) {
    const response = await recipientsApi.getEmployees(projectId, {
      q,
      page,
      size: EMPLOYEE_CHECK_PAGE_SIZE,
    })

    const match = response.items.find((employee) => employee.email.toLowerCase() === normalized)
    if (match) {
      return match.email
    }

    const loaded = (response.page + 1) * response.size
    if (loaded >= response.totalElements || response.items.length === 0) {
      return null
    }

    page += 1
  }
}

export const CreateTestMessageModal = ({onClose, projectId, campaignId, saveDraft}: CreateTestMessageModalProps) => {
  const titleId = useId()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [recipient, setRecipient] = useState<Employee>()
  const [emailError, setEmailError] = useState<string>()
  const [error, setError] = useState<string>()
  const [isSending, setIsSending] = useState(false)
  const sendingRef = useRef(false)
  const [sentTo, setSentTo] = useState<string>()
  const [testMessageId, setTestMessageId] = useState<string>()

  const testMail = useTestMail(campaignId)
  const testStatus = useTestMessage(campaignId, testMessageId)
  const query = search.trim().slice(0, MAX_SEARCH_LENGTH)
  const q = useDebouncedValue(query)
  const directory = useEmployees(projectId, {q}, page, Boolean(q))
  const isSearching = query !== q || directory.isPending || directory.isPlaceholderData
  const matches = isSearching ? [] : directory.data?.items ?? []
  const employees = recipient && !matches.some(({id}) => id === recipient.id) ? [recipient, ...matches] : matches
  const options = employees.map(({id, fullName, email}) => ({value: String(id), label: `${fullName} <${email}>`}))
  const total = directory.data?.totalElements ?? 0
  const close = () => {
    if (!sendingRef.current) onClose()
  }

  const clearFeedback = () => {
    setEmailError(undefined)
    setError(undefined)
    setSentTo(undefined)
    setTestMessageId(undefined)
  }

  const changeSearch = (value: string) => {
    setSearch(value)
    setPage(0)
    setRecipient(undefined)
    clearFeedback()
  }

  const selectRecipient = (id: string) => {
    setRecipient(employees.find((employee) => String(employee.id) === id))
    clearFeedback()
  }

  const handleSend = async () => {
    if (sendingRef.current) return

    const to = recipient?.email ?? search.trim()
    if (!to) {
      setEmailError('Найдите сотрудника по ФИО или введите его email')
      return
    }
    const localPart = to.split('@')[0] ?? ''
    if (to.length > 254 || localPart.length > 64 || hasControlChars(to) || !EMAIL_PATTERN.test(to)) {
      setEmailError('Выберите сотрудника из списка или введите корректный email')
      return
    }

    setError(undefined)
    setEmailError(undefined)
    sendingRef.current = true
    setIsSending(true)
    try {
      const allowedEmail = await findAllowedProjectEmail(projectId, to)
      if (!allowedEmail) {
        setEmailError('Адрес не принадлежит сотруднику, доступному в рамках ограничений проекта')
        return
      }

      await saveDraft?.()
      const response = await testMail.mutateAsync({ to: allowedEmail })
      setSentTo(allowedEmail)
      setTestMessageId(response.testMessageId)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Не удалось отправить тестовое письмо')
    } finally {
      sendingRef.current = false
      setIsSending(false)
    }
  }

  return (
    <Modal
      onClose={close}
      className={styles.modal}
      labelledBy={titleId}
    >
      <Modal.Header
        title={'Тестовое письмо'}
        titleId={titleId}
        description={'Отправим текущую версию письма на выбранный адрес. Для подстановки переменных используются данные сотрудника вашего аккаунта.'}
      />
      <Modal.Body>
        {
          error && <Notification type={'alert'} text={error} fullWidth />
        }
        {
          sentTo && <Notification
            type={'check'}
            text={`Письмо поставлено в очередь на отправку: ${sentTo}`}
            fullWidth
          />
        }
        {
          testStatus.data && (
            <div className={styles.trackingBox}>
              <div className={styles.trackingHeader}>
                <span>Статус проверки</span>
                <Badge
                  color={testStatus.data.status === 'FAILED' ? 'red' : testStatus.data.status === 'SENT' ? 'green' : 'blue'}
                  text={TEST_STATUS_LABELS[testStatus.data.status] ?? testStatus.data.status}
                />
              </div>
              {testStatus.data.errorCode && (
                <p className={styles.trackingError}>Ошибка: {testStatus.data.errorCode}</p>
              )}
              <div className={styles.trackingRow}>
                <span>Открытие:</span>
                <strong>
                  {testStatus.data.tracking.opened && testStatus.data.tracking.firstOpenedAt
                    ? `Да (${formatDateTime(testStatus.data.tracking.firstOpenedAt)})`
                    : testStatus.data.tracking.enabled ? 'Ожидаем…' : 'Отключено'}
                </strong>
              </div>
              <div className={styles.trackingRow}>
                <span>Переход по ссылке:</span>
                <strong>
                  {testStatus.data.tracking.clicked && testStatus.data.tracking.firstClickedAt
                    ? `Да (${formatDateTime(testStatus.data.tracking.firstClickedAt)})`
                    : testStatus.data.tracking.enabled ? 'Ожидаем…' : 'Отключено'}
                </strong>
              </div>
            </div>
          )
        }
        <InputLabel
          value={search}
          onChange={(e) => changeSearch(e.target.value)}
          type={'Input'}
          inputType={'search'}
          label={'ФИО или email получателя'}
          placeholder={'Введите имя или адрес сотрудника'}
          error={emailError}
          disabled={isSending}
          classNameInput={styles.input}
        />
        {query && (
          <div className={styles.results}>
            <label className={styles.employeeSelect}>
              Сотрудники проекта
              <Select
                options={[
                  {value: '', label: isSearching ? 'Поиск…' : options.length ? 'Выберите сотрудника' : 'Сотрудники не найдены'},
                  ...options,
                ]}
                value={recipient ? String(recipient.id) : ''}
                onChange={(event) => selectRecipient(event.currentTarget.value)}
                disabled={isSending || isSearching || !options.length}
                aria-busy={isSearching}
              />
            </label>
            {!isSearching && directory.isError && (
              <div className={styles.searchError}>
                <Notification type="alert" text="Не удалось загрузить список сотрудников" fullWidth />
                <Button type="secondary" size="S" label="Повторить" onClick={() => void directory.refetch()} />
              </div>
            )}
            {query === q && total > PAGE_SIZE && (
              <Pagination page={page} size={PAGE_SIZE} total={total} onChange={setPage} disabled={isSending || isSearching} />
            )}
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        <ButtonsBlockDown
          acceptTitle={isSending ? 'Отправляем…' : sentTo ? 'Отправить ещё раз' : 'Отправить'}
          onAccept={handleSend}
          cancelTitle={sentTo ? 'Закрыть' : 'Отмена'}
          onCancel={close}
          disabled={isSending}
        />
      </Modal.Footer>
    </Modal>
  )
}
