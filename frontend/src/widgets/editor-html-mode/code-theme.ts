import { EditorView } from '@uiw/react-codemirror'
import { createTheme } from '@uiw/codemirror-themes'
import { tags } from '@lezer/highlight'

const palette = {
  background: '#272a2d',
  foreground: '#e6e7e9',
  gutter: '#6b7076',
  gutterActive: '#c3c6ca',
}

const baseTheme = createTheme({
  theme: 'dark',
  settings: {
    background: palette.background,
    foreground: palette.foreground,
    caret: '#ffffff',
    selection: '#ffffff26',
    selectionMatch: '#ffffff14',
    lineHighlight: '#ffffff08',
    gutterBackground: palette.background,
    gutterForeground: palette.gutter,
    gutterActiveForeground: palette.gutterActive,
    gutterBorder: 'transparent',
    fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, 'Courier New', monospace",
  },
  styles: [
    { tag: [tags.tagName, tags.angleBracket], color: '#7cc4f8' },
    { tag: tags.attributeName, color: '#c9a7f5' },
    { tag: [tags.attributeValue, tags.string], color: '#a8d99a' },
    { tag: tags.comment, color: '#6b7076', fontStyle: 'italic' },
    { tag: tags.propertyName, color: '#f2c27b' },
    { tag: [tags.number, tags.unit], color: '#f2a07b' },
  ],
})

// The app's global `* { color; font-family }` reset would otherwise repaint every editor element.
const resetOverrides = EditorView.theme({
  '.cm-content, .cm-line': { color: palette.foreground },
  '.cm-scroller *': { fontFamily: 'inherit' },
  '.cm-gutterElement:not(.cm-activeLineGutter)': { color: palette.gutter },
  '.cm-gutterElement *': { color: 'inherit' },
})

export const mailCodeTheme = [baseTheme, resetOverrides]
