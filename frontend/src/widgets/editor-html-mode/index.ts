import { lazy } from 'react'

// CodeMirror is only needed in HTML mode, so it is kept out of the main bundle.
export const EditorHtmlMode = lazy(() =>
  import('./EditorHtmlMode').then((module) => ({ default: module.EditorHtmlMode })),
)

export const formatMailHtml = async (source: string) => {
  const { default: beautify } = await import('js-beautify')
  // Inline elements stay inline: breaking them onto new lines would add visible whitespace.
  return beautify.html(source, {
    indent_size: 2,
    wrap_line_length: 0,
    preserve_newlines: false,
  })
}
