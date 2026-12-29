import type { CanvasFrameEventProps, Component, Editor, RichTextEditorEventCallback } from 'grapesjs'
import type { MailVariableToken } from '@/entities/editor/model/mail-variables'

export function bindMailVariableInsertion(editor: Editor, onEditingChange: (isEditing: boolean) => void) {
  type TextEditingSession = RichTextEditorEventCallback['rte:enable']

  let active: TextEditingSession | undefined
  let lastRange: Range | undefined
  let selectionListeners: AbortController | undefined
  let frameListeners: AbortController | undefined
  let draggedToken: MailVariableToken | undefined

  function rememberCaret() {
    const rte = active?.[1]
    const selection = rte?.selection()
    if (!rte || !selection?.rangeCount) return

    const range = selection.getRangeAt(0)
    if (rte.el.contains(range.commonAncestorContainer)) lastRange = range.cloneRange()
  }

  function insert(token: MailVariableToken, range = lastRange) {
    const rte = active?.[1]
    const selection = rte?.selection()
    if (!rte || !selection || !range || !rte.el.contains(range.commonAncestorContainer)) return

    rte.el.focus()
    selection.removeAllRanges()
    selection.addRange(range)
    rte.exec('insertText', token)
    rememberCaret()
  }

  function findEditableText(target: Node | null) {
    let text: Component | undefined
    for (let node = target; node; node = node.parentNode) {
      const component = editor.Utils.helpers.getComponentModel(node)
      if (component?.isInstanceOf('text') && component.get('editable')) text = component
    }
    return text
  }

  function handleDragOver(event: DragEvent) {
    if (!draggedToken || !event.dataTransfer) return

    event.stopPropagation()
    if (!findEditableText(event.target as Node | null)) return

    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  async function handleDrop(event: DragEvent) {
    const token = draggedToken
    if (!token) return

    event.preventDefault()
    event.stopPropagation()
    const component = findEditableText(event.target as Node | null)
    const view = component?.getCurrentView() as TextEditingSession[0] | undefined
    if (!component || !view) return

    const doc = view.el.ownerDocument
    const { clientX, clientY } = event
    const caret = doc.caretPositionFromPoint?.(clientX, clientY)
    let range = caret ? doc.createRange() : doc.caretRangeFromPoint?.(clientX, clientY)
    if (caret) range?.setStart(caret.offsetNode, caret.offset)

    if (range && view.el.contains(range.startContainer)) {
      range.collapse(true)
    } else {
      range = doc.createRange()
      range.selectNodeContents(view.el)
      range.collapse(false)
    }

    if (active?.[0] !== view) {
      await active?.[0].disableEditing()
      editor.select(component)
      await view.onActive(event)
    }

    insert(token, range)
  }

  editor.on('canvas:frame:load:body', ({ window }: CanvasFrameEventProps) => {
    frameListeners?.abort()
    frameListeners = new AbortController()
    const capture = { capture: true, signal: frameListeners.signal }
    window.addEventListener('dragenter', handleDragOver, capture)
    window.addEventListener('dragover', handleDragOver, capture)
    window.addEventListener('drop', handleDrop, capture)
  })

  editor.on('rte:enable', (...session: TextEditingSession) => {
    selectionListeners?.abort()
    selectionListeners = new AbortController()
    active = session
    lastRange = undefined

    session[1].doc.addEventListener('selectionchange', rememberCaret, { signal: selectionListeners.signal })
    rememberCaret()
    onEditingChange(true)
  })

  editor.on('rte:disable', (view: TextEditingSession[0]) => {
    if (active?.[0] !== view) return

    selectionListeners?.abort()
    active = undefined
    lastRange = undefined
    onEditingChange(false)
  })

  editor.on('destroy', () => {
    selectionListeners?.abort()
    frameListeners?.abort()
  })

  return {
    startDrag(token: MailVariableToken) {
      draggedToken = token
    },
    endDrag() {
      draggedToken = undefined
    },
    insert(token: MailVariableToken) {
      rememberCaret()
      insert(token)
    },
    async finishEditing() {
      await active?.[0].disableEditing()
    },
  }
}
