import type { Block, Component, ComponentDefinition, Editor } from 'grapesjs'

const typography = {
  'font-family': 'Onest, Arial, sans-serif',
  'font-size': '16px',
  'line-height': '1.5',
  color: '#2a2d30',
}

function mailTable(type: 'mail-block' | 'mail-columns', ...cells: ComponentDefinition[]): ComponentDefinition {
  return {
    type,
    attributes: {
      'data-mail-block': type === 'mail-columns' ? 'columns' : '',
      role: 'presentation',
      width: '100%',
      border: '0',
      cellpadding: '0',
      cellspacing: '0',
    },
    components: [{ type: 'mail-tbody', components: [{ type: 'mail-row', components: cells }] }],
  }
}

function mailBlock(component: ComponentDefinition, padding = '12px 24px'): ComponentDefinition {
  return mailTable('mail-block', {
    type: 'mail-cell',
    attributes: { valign: 'top' },
    style: { padding },
    components: [component],
  })
}

// Outlook ignores padding on links, so the link sits in a cell that draws the button there
// (see mail-export.ts). Elsewhere the block-level link itself is the button.
function mailButton(link: ComponentDefinition): ComponentDefinition {
  return {
    type: 'mail-button',
    attributes: { 'data-mail-button': '', role: 'presentation', border: '0', cellpadding: '0', cellspacing: '0' },
    components: [{ type: 'mail-tbody', components: [{ type: 'mail-row', components: [{ type: 'mail-button-cell', components: [link] }] }] }],
  }
}

function mailColumn(): ComponentDefinition {
  return {
    type: 'mail-column',
    attributes: { 'data-mail-column': '', width: '50%', valign: 'top' },
    style: { height: '80px' },
  }
}

export const initialMail = [
  mailBlock({
    type: 'text',
    tagName: 'h1',
    content: 'Здравствуйте, {{имя}}!',
    style: { ...typography, margin: '0', 'font-size': '26px', 'font-weight': '700' },
  }),
  mailBlock({
    type: 'text',
    tagName: 'p',
    content: 'Текст письма',
    style: { ...typography, margin: '0' },
  }),
]

const blockCategories = {
  headings: 'Заголовки',
  content: 'Контент',
  layout: 'Структура',
}

export function registerMailBlocks(editor: Editor) {
  editor.BlockManager.add('heading', {
    label: 'Заголовок',
    category: blockCategories.headings,
    content: mailBlock({
      type: 'text',
      tagName: 'h1',
      content: 'Заголовок',
      style: { ...typography, margin: '0', 'font-size': '40px' },
    }),
    select: true,
  })

  editor.BlockManager.add('heading1', {
    label: 'Заголовок H1',
    category: blockCategories.headings,
    content: mailBlock({
      type: 'text',
      tagName: 'h1',
      content: 'Заголовок H1',
      style: { ...typography, margin: '0', 'font-size': '32px' },
    }),
    select: true,
  })

  editor.BlockManager.add('heading2', {
    label: 'Заголовок H2',
    category: blockCategories.headings,
    content: mailBlock({
      type: 'text',
      tagName: 'h2',
      content: 'Заголовок H2',
      style: { ...typography, margin: '0', 'font-size': '24px' },
    }),
    select: true,
  })

  editor.BlockManager.add('heading3', {
    label: 'Заголовок H3',
    category: blockCategories.headings,
    content: mailBlock({
      type: 'text',
      tagName: 'h2',
      content: 'Заголовок H3',
      style: { ...typography, margin: '0', 'font-size': '18px' },
    }),
    select: true,
  })

  editor.BlockManager.add('text', {
    label: 'Текст',
    category: blockCategories.content,
    content: mailBlock({
      type: 'text',
      tagName: 'p',
      content: 'Введите текст',
      style: { ...typography, margin: '0' },
    }),
  })

  editor.BlockManager.add('image', {
    label: 'Картинка',
    category: blockCategories.content,
    content: mailBlock({
      type: 'image',
      attributes: { alt: '' },
      style: { display: 'block', 'max-width': '100%', height: 'auto', border: '0' },
    }),
  })

  editor.BlockManager.add('button', {
    label: 'Кнопка',
    category: blockCategories.content,
    content: mailBlock(mailButton({
      type: 'link',
      content: 'Подробнее',
      attributes: { href: '#' },
      style: {
        ...typography,
        display: 'block',
        padding: '10px 30px',
        'background-color': '#1daff7',
        color: '#fff',
        'text-decoration': 'none',
      },
    })),
    select: true,
  })

  editor.BlockManager.add('link', {
    label: 'Ссылка',
    category: blockCategories.content,
    content: mailBlock({
      type: 'link',
      content: 'Текст ссылки',
      attributes: { href: '#' },
      style: {
        ...typography,
        color: '#1daff7',
        'text-decoration': 'underline',
      },
    }),
    select: true,
  })

  editor.BlockManager.add('divider', {
    label: 'Разделитель',
    category: blockCategories.layout,
    content: mailTable('mail-block', {
      type: 'mail-cell',
      style: { 'border-top': '1px solid #dcdde0', 'font-size': '0', 'line-height': '0' },
    }),
    select: true,
  })

  editor.BlockManager.add('sect50', {
    label: 'Две колонки',
    category: blockCategories.layout,
    content: mailTable('mail-columns', mailColumn(), mailColumn()),
    select: true,
  })

  editor.on('block:drag:stop', (table: Component | undefined, block: Block) => {
    if (!table || !['text', 'image'].includes(block.getId())) return

    const row = table.components().at(0)?.components().at(0)
    const content = row?.components().at(0)?.components().at(0)
    if (content) editor.select(content, { activate: true })
  })
}
