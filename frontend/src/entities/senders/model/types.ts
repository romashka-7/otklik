export interface Sender {
  id: number
  email: string
  displayName: string | null
}

export interface CreateSenderRequest {
  email: string
  displayName?: string | null
}
