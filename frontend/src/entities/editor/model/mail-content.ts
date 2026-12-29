export type EditorState = Record<string, unknown>

export interface MailContent {
  htmlBody: string
  editorState: EditorState | null
}
