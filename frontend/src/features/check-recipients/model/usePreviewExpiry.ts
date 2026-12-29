import {useCallback, useEffect, useState} from 'react'

export const usePreviewExpiry = (preview: {previewId: string, expiresAt: string} | undefined) => {
  const [expiredId, setExpiredId] = useState<string | null>(null)
  const previewId = preview?.previewId
  const expiresAt = preview?.expiresAt

  useEffect(() => {
    if (!previewId || !expiresAt) return
    const timer = setTimeout(() => setExpiredId(previewId), Math.max(0, Date.parse(expiresAt) - Date.now()))
    return () => clearTimeout(timer)
  }, [previewId, expiresAt])

  const markExpired = useCallback(() => {
    if (previewId) setExpiredId(previewId)
  }, [previewId])

  return {isExpired: previewId !== undefined && expiredId === previewId, markExpired}
}
