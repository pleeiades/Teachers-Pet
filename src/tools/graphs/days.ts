/** Days are kept as YYYY-MM-DD with no time zone, so they're read and shown as UTC. */
export type Day = string

export const EARLIEST_DAY = '2000-01-01'
export const LATEST_DAY = '2099-12-31'

/** Today where the teacher is. UTC would still say yesterday during a Queensland morning. */
export function today(now = new Date()): Day {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-AU', { ...options, timeZone: 'UTC' })
  return (day: Day) => formatter.format(new Date(day))
}

/** "5 Oct" */
export const shortDay = format({ day: 'numeric', month: 'short' })
/** "5 Oct 2026" */
export const fullDay = format({ day: 'numeric', month: 'short', year: 'numeric' })
/** "Monday 5 October" */
export const weekday = format({ weekday: 'long', day: 'numeric', month: 'long' })
