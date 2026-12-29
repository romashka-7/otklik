import { Suspense, useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react'
import type { AssetsCustomData, BlocksCustomData } from 'grapesjs'
import type { MailContent } from '@/entities/editor/model/mail-content'
import { BlocksCategories } from '@/entities/editor/ui/blocks-categories'
import { VariablesPanel } from '@/entities/editor/ui/variables-panel/VariablesPanel'
import { getMailHtml, initMailEditor } from '@/features/editor'
import { bindMailProperties, type MailProperties } from '@/features/editor/mail-properties'
import { bindMailVariableInsertion } from '@/features/editor/mail-variable-insertion'
import { ImagePicker } from '@/features/editor/ui/ImagePicker'
import { PropertiesPanel } from '@/features/editor/ui/PropertiesPanel'
import { EditorHtmlMode, formatMailHtml } from '@/widgets/editor-html-mode'
import { EditorHeader, type EditorHeaderProps } from '@/widgets/editor-header'
import styles from './MailEditor.module.css'

export interface MailEditorHandle {
  readContent: () => Promise<MailContent>
}

interface MailEditorProps {
  ref?: Ref<MailEditorHandle>
  initialContent: MailContent
  startEmpty?: boolean
  settings?: ReactNode
  feedback?: ReactNode
  header: Omit<EditorHeaderProps, 'editorType' | 'setEditorType' | 'previewDevice' | 'setPreviewDevice'>
}

export function MailEditor({ ref, initialContent, startEmpty = false, settings, feedback, header }: MailEditorProps) {
  const [initial] = useState(() => ({ ...initialContent, startEmpty }))
  const canvasRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<ReturnType<typeof initMailEditor> | null>(null)
  const variablesRef = useRef<ReturnType<typeof bindMailVariableInsertion> | null>(null)
  const [isReady, setIsReady] = useState(false)
  const [isEditingText, setIsEditingText] = useState(false)
  const [blocks, setBlocks] = useState<BlocksCustomData | null>(null)
  const [properties, setProperties] = useState<MailProperties | null>(null)
  const [assetPicker, setAssetPicker] = useState<AssetsCustomData | null>(null)
  const [editorType, setEditorType] = useState('Визуальный')
  const [previewDevice, setPreviewDevice] = useState('desktop')
  const [code, setCode] = useState(initial.htmlBody)
  const importedCode = useRef<string | null>(null)
  const displayedCode = useRef('')

  useEffect(() => {
    const canvas = canvasRef.current
    const scrollContainer = scrollRef.current
    if (!canvas || !scrollContainer) return

    const editor = initMailEditor({
      canvas,
      scrollContainer,
      onAssetPickerChange: setAssetPicker,
      onInit: (instance) => {
        instance.on('block:custom', setBlocks)
        variablesRef.current = bindMailVariableInsertion(instance, setIsEditingText)
        bindMailProperties(instance, setProperties)
        instance.onReady(() => {
          if (initial.editorState) instance.loadProjectData(initial.editorState)
          else if (initial.htmlBody || initial.startEmpty) instance.setComponents(initial.htmlBody)
          setIsReady(true)
        })
        instance.on('update', () => { importedCode.current = null })
      },
    })
    editorRef.current = editor

    return () => {
      editorRef.current = null
      variablesRef.current = null
      editor.destroy()
    }
  }, [initial])

  useEffect(() => {
    if (editorType === 'Визуальный') editorRef.current?.refresh()
  }, [editorType, previewDevice])

  const applyHtml = () => {
    const editor = editorRef.current
    if (!editor || displayedCode.current === code) return
    editor.Css.clear()
    editor.setComponents(code)
    displayedCode.current = code
    importedCode.current = code
  }

  const changeMode = async (mode: string) => {
    const editor = editorRef.current
    if (!editor || !isReady || mode === editorType) return
    if (mode === 'HTML') {
      await variablesRef.current?.finishEditing()
      const html = importedCode.current ?? getMailHtml(editor)
      const formatted = importedCode.current === null ? await formatMailHtml(html) : html
      displayedCode.current = formatted
      setCode(formatted)
    } else {
      applyHtml()
    }
    setEditorType(mode)
  }

  const readContent = async (): Promise<MailContent> => {
    const editor = editorRef.current
    if (!editor || !isReady) throw new Error('Редактор ещё загружается')
    await variablesRef.current?.finishEditing()
    if (editorType === 'HTML') {
      applyHtml()
      return { htmlBody: code, editorState: editor.getProjectData() }
    }
    return { htmlBody: importedCode.current ?? getMailHtml(editor), editorState: editor.getProjectData() }
  }

  useImperativeHandle(ref, () => ({ readContent }))

  return (
    <div className={settings ? styles.editorWithSettings : styles.editor} data-preview-device={previewDevice}>
      <div className={styles.headerWrapper}>
        <EditorHeader
          {...header}
          editorType={editorType}
          setEditorType={changeMode}
          previewDevice={previewDevice}
          setPreviewDevice={setPreviewDevice}
          disabled={header.disabled || !isReady}
        />
        {feedback}
      </div>
      {settings}
      <main className={styles.workspace} hidden={editorType === 'HTML'}>
        <aside className={styles.panel}>
          <div className={styles.interfaceBlock}>
            <h3>Блоки</h3>
            <BlocksCategories blocks={blocks} />
          </div>
          <VariablesPanel
            isEditingText={isEditingText}
            onInsert={(token) => variablesRef.current?.insert(token)}
            onDragStart={(token) => variablesRef.current?.startDrag(token)}
            onDragEnd={() => variablesRef.current?.endDrag()}
          />
        </aside>
        <div className={styles.canvasContainer} ref={scrollRef}>
          <div className={styles.canvas} ref={canvasRef} />
        </div>
        <aside className={styles.propertiesPanel}>
          <PropertiesPanel properties={properties} />
        </aside>
      </main>
      {editorType === 'HTML' && (
        <Suspense fallback={null}>
          <EditorHtmlMode code={code} onChange={setCode} />
        </Suspense>
      )}
      {assetPicker && <ImagePicker picker={assetPicker} />}
    </div>
  )
}
