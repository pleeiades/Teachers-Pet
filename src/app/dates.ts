const DAY = 24 * 60 * 60 * 1000

const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0)

/** "today", "yesterday", "3 days ago" or "12 March 2026". */
export function describeDay(time: number, now = Date.now()): string {
  // Rounded, because a day is 23 or 25 hours long when daylight saving changes.
  const days = Math.round((startOfDay(now) - startOfDay(time)) / DAY)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  return new Date(time).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function count(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en-AU')} ${n === 1 ? one : many}`
}
