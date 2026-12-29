import {ApiError} from '@/shared/api'

export const getPreviewErrorMessage = (error: unknown) => {
  if (!(error instanceof ApiError)) return 'Не удалось рассчитать состав'
  switch (error.code) {
    case 'INVALID_RECIPIENT_SELECTION':
      return 'Часть выбранных групп или подразделений больше недоступна. Измените выбор на шаге «Адресаты»'
    case 'RECIPIENT_SOURCE_UNAVAILABLE':
      return 'Источник адресатов временно недоступен. Попробуйте пересчитать позже'
    case 'CAMPAIGN_NOT_EDITABLE':
      return 'Рассылка уже не черновик — расчёт состава недоступен'
    case 'INVALID_EMPLOYEE_EMAIL':
      return 'Некорректный формат email среди введённых адресов'
    case 'EMPLOYEE_EMAIL_UNAVAILABLE':
      return 'Один или несколько введённых email недоступны для этого проекта'
    default:
      return error.message
  }
}
