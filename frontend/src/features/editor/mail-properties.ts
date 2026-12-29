import type { Component, Editor } from 'grapesjs'

export type MailAlign = 'left' | 'center' | 'right'
export type MailDecoration = 'bold' | 'underline' | 'strikethrough' | 'italic'

export interface MailDecorationToggle {
  id: MailDecoration
  active: boolean
  toggle: () => void
}

interface StyleField {
  id: string
  label: string
  property: string
  value: string
  setValue: (value: string) => void
}

export type MailProperty =
  | (StyleField & { kind: 'text' })
  | (StyleField & { kind: 'select'; options: ReadonlyArray<{ value: string; label: string }> })
  | { kind: 'color'; id: string; label: string; value: string; presets: ReadonlyArray<string>; setValue: (hex: string) => void }
  | { kind: 'decoration'; id: string; label: string; toggles: MailDecorationToggle[] }
  | { kind: 'align'; id: string; label: string; value: MailAlign | undefined; setValue: (align: MailAlign) => void }
  | { kind: 'link'; id: string; label: string; value: string; setValue: (href: string) => void }

export interface MailProperties {
  id: string
  label: string
  fields: MailProperty[]
}

// Email HTML cannot use CSS variables, so these are the values of --brand-primary, --text-primary, --text-muted.
const colorPresets = ['#1daff7', '#2a2d30', '#82858e']

const fontFamilyOptions = [
  { value: 'Onest, Arial, sans-serif', label: 'Onest' },
  { value: 'Arial, sans-serif', label: 'Arial' },
  { value: 'Georgia, serif', label: 'Georgia' },
]

const paddingSides = ['padding-top', 'padding-right', 'padding-bottom', 'padding-left']

function readComputed(target: Component, property: string) {
  const element = target.getEl()
  return element?.ownerDocument.defaultView?.getComputedStyle(element).getPropertyValue(property) ?? ''
}

function readStyle(target: Component, property: string) {
  return String(target.getStyle()[property] ?? readComputed(target, property))
}

function updateStyle(target: Component, changes: Record<string, string | undefined>) {
  const nextStyle = { ...target.getStyle() }
  for (const [property, value] of Object.entries(changes)) {
    if (value) nextStyle[property] = value
    else delete nextStyle[property]
  }
  target.setStyle(nextStyle)
}

function readField(target: Component, property: string, label: string): StyleField {
  const style = target.getStyle()
  const hasPaddingSides = property === 'padding' && paddingSides.some((side) => style[side] !== undefined)
  const value = hasPaddingSides ? readComputed(target, property) : readStyle(target, property)

  return {
    id: property,
    label,
    property,
    value,
    setValue(nextValue) {
      const sides = property === 'padding' ? Object.fromEntries(paddingSides.map((side) => [side, undefined])) : {}
      updateStyle(target, { ...sides, [property]: nextValue })
    },
  }
}

function toHex(value: string) {
  const color = value.trim().toLowerCase()
  if (/^#[\da-f]{6}$/.test(color)) return color
  if (/^#[\da-f]{3}$/.test(color)) return `#${[...color.slice(1)].map((digit) => digit + digit).join('')}`
  const rgb = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/)
  if (!rgb || rgb[4] === '0') return undefined
  return `#${rgb.slice(1, 4).map((channel) => Number(channel).toString(16).padStart(2, '0')).join('')}`
}

function readColor(target: Component, property: 'color' | 'background-color', label: string): MailProperty {
  const styleValue = String(target.getStyle()[property] ?? '')
  return {
    kind: 'color',
    id: property,
    label,
    value: toHex(styleValue) ?? toHex(readComputed(target, property)) ?? '',
    presets: colorPresets,
    setValue: (hex) => updateStyle(target, { [property]: hex }),
  }
}

function readDecoration(target: Component): MailProperty {
  const weight = readStyle(target, 'font-weight')
  const bold = weight === 'bold' || Number(weight) >= 600
  const italic = readStyle(target, 'font-style') === 'italic'
  const lines = new Set(readStyle(target, 'text-decoration-line').split(/\s+/).filter((line) => line && line !== 'none'))

  const toggleLine = (line: 'underline' | 'line-through') => {
    const next = new Set(lines)
    if (next.has(line)) next.delete(line)
    else next.add(line)
    updateStyle(target, {
      'text-decoration-line': undefined,
      'text-decoration': next.size ? [...next].join(' ') : 'none',
    })
  }

  return {
    kind: 'decoration',
    id: 'decoration',
    label: 'Начертание',
    toggles: [
      { id: 'bold', active: bold, toggle: () => updateStyle(target, { 'font-weight': bold ? '400' : '700' }) },
      { id: 'underline', active: lines.has('underline'), toggle: () => toggleLine('underline') },
      { id: 'strikethrough', active: lines.has('line-through'), toggle: () => toggleLine('line-through') },
      { id: 'italic', active: italic, toggle: () => updateStyle(target, { 'font-style': italic ? undefined : 'italic' }) },
    ],
  }
}

function toAlign(value: string): MailAlign | undefined {
  if (value === 'left' || value === 'start') return 'left'
  if (value === 'right' || value === 'end') return 'right'
  if (value === 'center') return 'center'
  return undefined
}

// Text aligns its own lines.
function readTextAlign(target: Component): MailProperty {
  return {
    kind: 'align',
    id: 'align',
    label: 'Выравнивание',
    value: toAlign(readStyle(target, 'text-align')),
    setValue: (align) => updateStyle(target, { 'text-align': align }),
  }
}

// Buttons and images are positioned inside their block's cell. The `align` attribute is for Outlook,
// and the block-level image and button table also need auto margins.
function readBlockAlign(target: Component, cell: Component): MailProperty {
  const box = target.isInstanceOf('image') ? target : target.closestType((parent) => parent.isInstanceOf('mail-button'))

  return {
    kind: 'align',
    id: 'align',
    label: 'Выравнивание',
    value: toAlign(readStyle(cell, 'text-align')),
    setValue(align) {
      updateStyle(cell, { 'text-align': align })
      cell.addAttributes({ align })
      if (box) {
        updateStyle(box, {
          'margin-left': align === 'left' ? '0' : 'auto',
          'margin-right': align === 'right' ? '0' : 'auto',
        })
      }
    },
  }
}

function readLink(target: Component): MailProperty {
  return {
    kind: 'link',
    id: 'href',
    label: 'Ссылка',
    value: String(target.getAttributes().href ?? ''),
    setValue: (href) => target.addAttributes({ href: href || '#' }),
  }
}

const isMailButtonLink = (target: Component) =>
  target.isInstanceOf('link') && Boolean(target.closestType((parent) => parent.isInstanceOf('mail-button')))

function getLabel(target: Component) {
  if (/^h[1-6]$/.test(target.get('tagName') ?? '')) return 'Заголовок'
  if (isMailButtonLink(target)) return 'Кнопка'
  if (target.isInstanceOf('link')) return 'Ссылка'
  if (target.isInstanceOf('text')) return 'Текст'
  if (target.isInstanceOf('image')) return 'Картинка'
  if (target.isInstanceOf('mail-column')) return 'Колонка'
  if (target.isInstanceOf('cell')) {
    return target.getStyle()['border-top'] ? 'Разделитель' : 'Ячейка'
  }
  return target.isInstanceOf('table') ? 'Таблица' : target.getName()
}

const onlyChild = (component?: Component) =>
  component?.components().length === 1 ? component.getChildAt(0) : undefined

// The block toolbar selects the table, while typography belongs to the content of its cell.
// A button keeps its link in one more single-cell table, so every such table is looked through.
function findContent(component: Component) {
  let target = component
  while (target.isInstanceOf('table')) {
    const cell = onlyChild(onlyChild(onlyChild(target)))
    if (!cell) break
    const content = onlyChild(cell)
    target = content && !content.is('textnode') ? content : cell
  }
  return target
}

export function getMailProperties(component?: Component): MailProperties | null {
  if (!component || component.get('tagName') === 'body') return null

  const target = findContent(component)
  const parentCell = target.closestType((parent) => parent.isInstanceOf('cell') && !parent.isInstanceOf('mail-button-cell'))

  // `link` extends `text`, so it has to be told apart first.
  const isButton = isMailButtonLink(target)
  const isLink = target.isInstanceOf('link') && !isButton
  const isText = !isButton && !isLink && target.isInstanceOf('text')
  const isImage = target.isInstanceOf('image')
  const layout = isButton || target.isInstanceOf('cell') ? target : parentCell ?? target
  const fields: MailProperty[] = []

  if (isText || isButton || isLink) {
    fields.push(
      { kind: 'select', ...readField(target, 'font-family', 'Шрифт'), options: fontFamilyOptions },
      { kind: 'text', ...readField(target, 'font-size', 'Размер') },
      readDecoration(target),
      readColor(target, 'color', 'Цвет'),
    )
  }
  if (isText) fields.push(readTextAlign(target))
  if ((isButton || isLink || isImage) && parentCell) fields.push(readBlockAlign(target, parentCell))
  if (isText || isButton || isLink) fields.push({ kind: 'text', ...readField(target, 'line-height', 'Межстрочный интервал') })

  fields.push(readColor(layout, 'background-color', 'Фон'))
  if (!layout.isInstanceOf('table')) {
    fields.push({ kind: 'text', ...readField(layout, 'padding', 'Отступы') })
  }
  if (isButton || isLink) fields.push(readLink(target))

  return { id: component.getId(), label: getLabel(target), fields }
}

export function bindMailProperties(editor: Editor, update: (properties: MailProperties | null) => void) {
  const events = 'component:toggled component:styleUpdate component:update:attributes undo redo'
  const refresh = () => update(getMailProperties(editor.getSelected()))
  editor.on(events, refresh)
  editor.on('destroy', () => editor.off(events, refresh))
  refresh()
}
