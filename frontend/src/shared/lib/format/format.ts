export const parseValidDate = (iso?: string | null): Date | null => {
  if (!iso || typeof iso !== 'string') return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() < 2000) return null
  return date
}

export const formatDate = (iso?: string | null) => {
  const date = parseValidDate(iso)
  return date
    ? date.toLocaleDateString('ru-RU', {day: '2-digit', month: '2-digit', year: 'numeric'})
    : '—'
}

export const formatTime = (iso?: string | null) => {
  const date = parseValidDate(iso)
  return date
    ? date.toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'})
    : '—'
}

export const formatDateTime = (iso?: string | null) => {
  const date = parseValidDate(iso)
  return date ? `${formatDate(iso)} в ${formatTime(iso)}` : '—'
}

export const plural = (count: number, [one, few, many]: [string, string, string]) => {
  const mod10 = Math.abs(count) % 10
  const mod100 = Math.abs(count) % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}
