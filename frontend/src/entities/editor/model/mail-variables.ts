export const mailVariables = [
  { token: ' {{имя}}', label: 'Имя' },
  { token: ' {{фио}}', label: 'ФИО' },
  { token: ' {{город}}', label: 'Город' },
  { token: ' {{подразделение}}', label: 'Подразделение' },
] as const

export type MailVariableToken = typeof mailVariables[number]['token']
