import {ApiError} from '@/shared/api'
import type {Campaign} from '@/entities/campaigns'
import type {RecipientPreview} from '@/entities/recipients'

interface PreviewState {
  isExpired: boolean
  isOutdated: boolean
}

export const getLaunchProblems = (campaign: Campaign, preview: RecipientPreview, state: PreviewState) => {
  const problems: string[] = []
  if (campaign.senderId == null) problems.push('Не выбран отправитель. Выберите его ниже или в редакторе письма')
  if (!campaign.subject?.trim()) problems.push('Не заполнена тема письма. Укажите её в редакторе письма')
  if (preview.acceptedCount === 0) problems.push('Нет адресатов. Выберите их на шаге «Адресаты»')
  if (state.isOutdated) problems.push('Выбор адресатов изменился после расчёта. Пересчитайте на шаге «Проверка»')
  else if (state.isExpired) problems.push('Результат расчёта устарел. Пересчитайте на шаге «Проверка»')
  return problems
}

export const getLaunchErrorMessage = (error: unknown) => {
  if (!(error instanceof ApiError)) return 'Не удалось запустить рассылку'
  switch (error.code) {
    case 'SENDER_REQUIRED':
      return 'Не выбран отправитель. Выберите его ниже или в редакторе письма'
    case 'RECIPIENTS_REQUIRED':
      return 'Нет допустимых адресатов. Выберите их на шаге «Адресаты»'
    case 'CAMPAIGN_NOT_EDITABLE':
      return 'Рассылку уже запустили или она больше не черновик'
    case 'INVALID_SCHEDULED_AT':
      return 'Время отправки должно быть в будущем (для рассылки по часовому поясу — во всех поясах получателей)'
    case 'UNSUPPORTED_SEND_MODE':
      return 'Отложенная отправка недоступна для выбранного режима'
    case 'UNSUPPORTED_SCHEDULE_MODE':
      return 'Выбранный режим планирования доступен только для индивидуальных писем сотрудникам с известным часовым поясом'
    case 'INVALID_TIME_ZONE':
      return 'Указан некорректный часовой пояс'
    case 'MAIL_GROUPS_NOT_ALLOWED':
      return 'Почтовые группы запрещены в этом проекте'
    case 'MAIL_GROUP_PERSONALIZATION_UNSUPPORTED':
      return 'Персональные переменные нельзя использовать при отправке на почтовые группы'
    case 'IDEMPOTENCY_CONFLICT':
      return 'Параметры запуска изменились с момента прошлой попытки. Попробуйте ещё раз'
    default:
      return error.message
  }
}
