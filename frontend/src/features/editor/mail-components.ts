import type { Component, ComponentDelegateProps, Editor } from 'grapesjs'

// Every mail block is `table > tbody > tr > td > content`. Only the table itself may be moved,
// and only into the mail root or a column, so blocks never end up nested in each other's cells.

const findMailBlock = (component: Component) => component.closestType((parent) => parent.isInstanceOf('mail-block'))

// Moving, copying or removing anything inside a block acts on the whole block.
const toBlock: ComponentDelegateProps = { move: findMailBlock, copy: findMailBlock, remove: findMailBlock }

const isTag = (el: HTMLElement, tagName: string) => el.tagName?.toLowerCase() === tagName

export function registerMailComponents(editor: Editor) {
  const { Components } = editor

  Components.addType('mail-block', {
    extend: 'table',
    isComponent: (el) => isTag(el, 'table') && el.getAttribute('data-mail-block') === '',
    model: {
      defaults: {
        draggable: (_source: Component, target: Component) => target.is('wrapper') || target.is('mail-column'),
      },
    },
  })

  Components.addType('mail-columns', {
    extend: 'mail-block',
    isComponent: (el) => isTag(el, 'table') && el.getAttribute('data-mail-block') === 'columns',
    model: {
      defaults: {
        draggable: (_source: Component, target: Component) => target.is('wrapper'),
      },
    },
  })

  // Table internals are skipped by "select parent" and never accept drops.
  const structural = { selectable: false, hoverable: false, draggable: false, droppable: false }
  const inMailBlock = (el: HTMLElement) => {
    const table = el.closest('table')
    return !!table && (table.hasAttribute('data-mail-block') || table.hasAttribute('data-mail-button'))
  }

  Components.addType('mail-tbody', {
    extend: 'tbody',
    isComponent: (el) => isTag(el, 'tbody') && inMailBlock(el),
    model: { defaults: structural },
  })

  Components.addType('mail-row', {
    extend: 'row',
    isComponent: (el) => isTag(el, 'tr') && inMailBlock(el),
    model: { defaults: structural },
  })

  Components.addType('mail-cell', {
    extend: 'cell',
    isComponent: (el) => isTag(el, 'td') && !el.hasAttribute('data-mail-column') && !!el.closest('[data-mail-block]'),
    model: {
      defaults: {
        droppable: false,
        delegate: toBlock,
      },
    },
  })

  Components.addType('mail-column', {
    extend: 'cell',
    isComponent: (el) => isTag(el, 'td') && el.hasAttribute('data-mail-column'),
    model: {
      defaults: {
        droppable: (source: Component) => source.isInstanceOf('mail-block') && !source.isInstanceOf('mail-columns'),
        delegate: toBlock,
      },
    },
  })

  // The button's table only frames its link for Outlook; the link is what gets selected and edited.
  // Registered after `mail-cell`, so its cell is matched first.
  Components.addType('mail-button', {
    extend: 'table',
    isComponent: (el) => isTag(el, 'table') && el.hasAttribute('data-mail-button'),
    model: { defaults: structural },
  })

  Components.addType('mail-button-cell', {
    extend: 'cell',
    isComponent: (el) => isTag(el, 'td') && !!el.closest('table')?.hasAttribute('data-mail-button'),
    model: { defaults: { ...structural, delegate: toBlock } },
  })

  // Outside a block `findMailBlock` returns null and GrapesJS falls back to the component itself.
  for (const type of ['text', 'link', 'image']) {
    Components.addType(type, { model: { defaults: { delegate: toBlock } } })
  }
}
