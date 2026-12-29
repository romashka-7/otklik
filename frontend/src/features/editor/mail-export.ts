import type { Editor } from 'grapesjs'

// Outlook for Windows renders mail with Word: it ignores `padding` and `display` on links, `max-width`,
// unitless `line-height` and empty cells. The editor keeps markup that browsers render, and the export
// adds what Outlook needs on top without changing how other clients show the mail.

type Style = Map<string, string>

// Styles are edited as text: the CSSOM drops `mso-*` properties and rewrites colors to rgb().
function readStyle(element: Element): Style {
  const style: Style = new Map()
  for (const declaration of (element.getAttribute('style') ?? '').split(';')) {
    const colon = declaration.indexOf(':')
    if (colon > 0) style.set(declaration.slice(0, colon).trim().toLowerCase(), declaration.slice(colon + 1).trim())
  }
  return style
}

function writeStyle(element: Element, style: Style) {
  element.setAttribute('style', [...style].map(([property, value]) => `${property}:${value}`).join(';'))
}

function getPadding(style: Style) {
  const padding = style.get('padding')
  if (padding) return padding
  const sides = ['top', 'right', 'bottom', 'left'].map((side) => style.get(`padding-${side}`) ?? '0')
  return sides.some((side) => side !== '0') ? sides.join(' ') : undefined
}

// The button's box is drawn by the link in browsers and by its cell in Outlook.
function mirrorButton(cell: Element) {
  const link = cell.querySelector(':scope > a')
  if (!link) return

  const linkStyle = readStyle(link)
  const cellStyle = readStyle(cell)
  const background = linkStyle.get('background-color')
  const padding = getPadding(linkStyle)

  cellStyle.delete('background-color')
  cellStyle.delete('mso-padding-alt')
  cell.removeAttribute('bgcolor')
  if (background) {
    cell.setAttribute('bgcolor', background)
    cellStyle.set('background-color', background)
  }
  if (padding) cellStyle.set('mso-padding-alt', padding)
  writeStyle(cell, cellStyle)
}

// `line-height: 1.5` becomes pixels, and Outlook is told to use them exactly instead of as a minimum.
function fixLineHeight(element: Element) {
  const style = readStyle(element)
  const lineHeight = style.get('line-height')
  if (!lineHeight) return

  const fontSize = style.get('font-size')?.match(/^(\d*\.?\d+)px$/)
  if (/^\d*\.?\d+$/.test(lineHeight) && fontSize) {
    style.set('line-height', `${Math.round(Number(lineHeight) * Number(fontSize[1]))}px`)
  }
  if (style.get('line-height')!.endsWith('px')) style.set('mso-line-height-rule', 'exactly')
  writeStyle(element, style)
}

// Outlook gives an empty cell the height of a text line, so the divider gets a 1px line of its own.
function fixDivider(cell: Element) {
  const style = readStyle(cell)
  if (!style.has('border-top') || cell.childNodes.length > 0) return

  style.set('font-size', '1px')
  style.set('line-height', '1px')
  writeStyle(cell, style)
  cell.innerHTML = '&nbsp;'
}

// Outlook adds horizontal spacing around nested tables.
function fixTable(table: Element) {
  const style = readStyle(table)
  style.set('mso-table-lspace', '0pt')
  style.set('mso-table-rspace', '0pt')
  writeStyle(table, style)
}

function stripBoxSizing(element: Element) {
  const style = readStyle(element)
  if (!style.delete('box-sizing')) return
  if (style.size === 0) element.removeAttribute('style')
  else writeStyle(element, style)
}

export function toOutlookHtml(inlinedHtml: string) {
  const document = new DOMParser().parseFromString(inlinedHtml, 'text/html')
  const { body } = document

  body.querySelectorAll('[style*="box-sizing"]').forEach(stripBoxSizing)
  body.querySelectorAll('table[data-mail-button] td').forEach(mirrorButton)
  body.querySelectorAll('td').forEach(fixDivider)
  body.querySelectorAll('[style*="line-height"]').forEach(fixLineHeight)
  body.querySelectorAll('table').forEach(fixTable)

  // Mail clients replace or strip `<body>`, so the mail is sent as its content.
  return body.innerHTML
}

/** HTML of the mail with inlined styles, ready to be sent. */
export function getMailHtml(editor: Editor) {
  return toOutlookHtml(editor.runCommand('gjs-get-inlined-html'))
}
