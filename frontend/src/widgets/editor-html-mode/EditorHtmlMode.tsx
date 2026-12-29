import styles from './EditorHtmlMode.module.css'
import CodeMirror, { EditorView } from '@uiw/react-codemirror'
import { html } from '@codemirror/lang-html'
import { useEffect, useState } from 'react'
import { mailCodeTheme } from './code-theme'

interface EditorHtmlModeProps {
  code: string
  onChange: (code: string) => void
}

const extensions = [html(), EditorView.lineWrapping]
const PREVIEW_DELAY = 300

export const EditorHtmlMode = ({ code, onChange }: EditorHtmlModeProps) => {
  const [previewCode, setPreviewCode] = useState(code)

  useEffect(() => {
    const timeout = setTimeout(() => setPreviewCode(code), PREVIEW_DELAY)
    return () => clearTimeout(timeout)
  }, [code])

  return (
    <main className={styles.container}>
      <section className={styles.code} aria-label="HTML письма">
        <CodeMirror
          className={styles.codeMirror}
          value={code}
          onChange={onChange}
          extensions={extensions}
          theme={mailCodeTheme}
          height="100%"
          basicSetup={{ foldGutter: true, highlightActiveLine: true, highlightActiveLineGutter: true }}
        />
      </section>

      <section className={styles.previewContainer}>
        {/* An empty sandbox keeps scripts in the pasted HTML from running. */}
        <iframe className={styles.preview} title="Превью письма" sandbox="" srcDoc={previewCode} />
      </section>
    </main>
  )
}
