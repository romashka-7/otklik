// HTML писем для моков. Повторяет разметку блоков редактора (features/editor/mail-blocks.ts):
// каждый блок — table[data-mail-block] > tbody > tr > td > контент, стили инлайновые.
// Импортировать из features нельзя (entities ниже по слоям), поэтому значения продублированы —
// при изменении стилей блоков в редакторе поправь и здесь.

type Style = Record<string, string>

const typography: Style = {
  'font-family': 'Onest, Arial, sans-serif',
  'font-size': '16px',
  'line-height': '1.5',
  color: '#2a2d30',
}

const css = (style: Style) => Object.entries(style).map(([key, value]) => `${key}:${value}`).join(';')

const table = (kind: '' | 'columns', cells: string) =>
  `<table data-mail-block="${kind}" role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">` +
  `<tbody><tr>${cells}</tr></tbody></table>`

const block = (content: string, padding = '12px 24px') =>
  table('', `<td valign="top" style="${css({ padding })}">${content}</td>`)

const heading = (tag: 'h1' | 'h2', text: string, style: Style) =>
  block(`<${tag} style="${css({ ...typography, margin: '0', ...style })}">${text}</${tag}>`)

const column = (content: string) => `<td data-mail-column="" width="50%" valign="top">${content}</td>`

export const mail = {
  /** Приветствие как в initialMail редактора */
  title: (text: string) => heading('h1', text, { 'font-size': '26px', 'font-weight': '700' }),
  h1: (text: string) => heading('h1', text, { 'font-size': '32px' }),
  h2: (text: string) => heading('h2', text, { 'font-size': '24px' }),
  h3: (text: string) => heading('h2', text, { 'font-size': '18px' }),

  text: (text: string) => block(`<p style="${css({ ...typography, margin: '0' })}">${text}</p>`),

  button: (text: string, href = '#') => block(
    '<table data-mail-button="" role="presentation" border="0" cellpadding="0" cellspacing="0"><tbody><tr><td>' +
    `<a href="${href}" style="${css({
      ...typography,
      display: 'block',
      padding: '10px 30px',
      'background-color': '#1daff7',
      color: '#fff',
      'text-decoration': 'none',
    })}">${text}</a>` +
    '</td></tr></tbody></table>',
  ),

  divider: () => table('', `<td style="${css({
    'border-top': '1px solid #dcdde0',
    'font-size': '0',
    'line-height': '0',
  })}"></td>`),

  /** «Две колонки»: в каждую колонку кладутся обычные блоки */
  columns: (left: string[], right: string[]) => table('columns', column(left.join('')) + column(right.join(''))),
}

export const composeMail = (...blocks: string[]) => blocks.join('')
