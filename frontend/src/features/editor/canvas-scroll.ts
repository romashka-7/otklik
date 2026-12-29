import type { CanvasFrameEventProps, Editor } from 'grapesjs'

const EDGE = 60
const MAX_STEP = 20

export function bindCanvasScroll(editor: Editor, container: HTMLElement) {
  let frameDocument: Document | undefined
  const syncMinHeight = () => {
    if (!frameDocument) return
    const { paddingTop, paddingBottom } = getComputedStyle(container)
    const visible = container.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom)
    frameDocument.documentElement.style.setProperty('--mail-min-height', `${Math.max(visible, 0)}px`)
  }

  const onFrameLoad = ({ window }: CanvasFrameEventProps) => {
    frameDocument = window.document
    syncMinHeight()
  }
  const resizeObserver = new ResizeObserver(syncMinHeight)
  resizeObserver.observe(container)
  editor.on('canvas:frame:load:body', onFrameLoad)

  let pointerY: number | undefined
  let frameRequest = 0
  let dragListeners: AbortController | undefined

  const scrollStep = () => {
    if (pointerY !== undefined) {
      const { top, bottom } = container.getBoundingClientRect()
      let delta = 0
      if (pointerY < top + EDGE) delta = pointerY - (top + EDGE)
      else if (pointerY > bottom - EDGE) delta = pointerY - (bottom - EDGE)
      if (delta) container.scrollTop += Math.max(-MAX_STEP, Math.min(MAX_STEP, delta / 3))
    }
    frameRequest = requestAnimationFrame(scrollStep)
  }

  const stopDrag = () => {
    dragListeners?.abort()
    dragListeners = undefined
    cancelAnimationFrame(frameRequest)
    pointerY = undefined
  }

  const startDrag = () => {
    stopDrag()
    dragListeners = new AbortController()
    const { signal } = dragListeners
    const frameWindow = editor.Canvas.getWindow()
    // Pointer events inside the frame report coordinates relative to the frame.
    const trackInFrame = (event: MouseEvent) => {
      pointerY = editor.Canvas.getFrameEl().getBoundingClientRect().top + event.clientY
    }
    const trackOutside = (event: MouseEvent) => {
      pointerY = event.clientY
    }
    for (const type of ['mousemove', 'dragover'] as const) {
      frameWindow.addEventListener(type, trackInFrame, { signal })
      window.addEventListener(type, trackOutside, { signal })
    }
    frameRequest = requestAnimationFrame(scrollStep)
  }

  const startEvents = 'block:drag:start component:drag:start'
  const stopEvents = 'block:drag:stop component:drag:end'
  editor.on(startEvents, startDrag)
  editor.on(stopEvents, stopDrag)
  editor.on('destroy', () => {
    stopDrag()
    resizeObserver.disconnect()
    editor.off(startEvents, startDrag)
    editor.off(stopEvents, stopDrag)
    editor.off('canvas:frame:load:body', onFrameLoad)
  })
}
