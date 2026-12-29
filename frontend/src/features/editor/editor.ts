import grapesjs, { type AssetsCustomData, type Editor, usePlugin as configurePlugin } from 'grapesjs'
import newsletter from 'grapesjs-preset-newsletter'
import onestUrl from '@/shared/assets/fonts/Onest-VariableFont_wght.ttf?url'
import 'grapesjs/dist/css/grapes.min.css'
import { initialMail, registerMailBlocks } from './mail-blocks'
import { registerMailComponents } from './mail-components'
import { bindCanvasScroll } from './canvas-scroll'

interface InitMailEditorProps {
  canvas: HTMLElement,
  scrollContainer: HTMLElement,
  onInit?: (editor: Editor) => void
  onAssetPickerChange?: (picker: AssetsCustomData | null) => void
}

export const initMailEditor = (
  {
    canvas,
    scrollContainer,
    onInit,
    onAssetPickerChange,
  } : InitMailEditorProps
)=> {
  const editor = grapesjs.init({
    container: canvas,
    height: 'auto',
    storageManager: false,
    // The default `* { box-sizing: border-box }` gets inlined into every exported tag, and Outlook ignores it.
    // Without it the canvas also renders boxes the way mail clients do.
    protectedCss: '',
    panels: {
      defaults: []
    },
    plugins: [
      configurePlugin(newsletter, {
        blocks: [],
        useCustomTheme: false,
        showBlocksOnLoad: false,
        showStylesOnChange: false,
        updateStyleManager: false,
      }),
      (editor) => {
        editor.Panels.getPanels().reset([])
        registerMailComponents(editor)
        registerMailBlocks(editor)
        bindCanvasScroll(editor, scrollContainer)
        onInit?.(editor)
      }
    ],
    blockManager: {
      custom: true
    },
    assetManager: onAssetPickerChange && {
      custom: {
        open: (picker: AssetsCustomData) => onAssetPickerChange(picker),
        close: () => onAssetPickerChange(null),
      },
    },
    styleManager: {
      custom: true,
      sectors: [],
    },
    canvas: {
      frameStyle: `
        @font-face {
          font-family: Onest;
          src: url("${onestUrl}") format("truetype");
          font-weight: 100 900;
          font-display: swap;
        }
        body { margin: 0; background-color: #fff; min-height: var(--mail-min-height, 0px); }
      `,
    },
    deviceManager: {
      devices: [{ id: 'desktop', name: 'Desktop', width: '', height: 'auto' }],
    },
  })
  editor.setComponents(initialMail)
  return editor
}
