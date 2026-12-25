/** The timer's arithmetic. All times are in milliseconds. */

export const MINUTE = 60_000
export const LONGEST = 60

export interface Clock {
  /** What a full picture stands for. */
  total: number
  /** When it runs out, or null while it's paused. Using a fixed end keeps it right if the browser slows the page down. */
  endsAt: number | null
  /** What was left when it was paused. */
  left: number
}

export function startClock(minutes: number, now: number): Clock {
  const total = minutes * MINUTE
  return { total, endsAt: now + total, left: total }
}

export function timeLeft(clock: Clock, now: number): number {
  const left = clock.endsAt === null ? clock.left : clock.endsAt - now
  return Math.min(Math.max(left, 0), clock.total)
}

export function pause(clock: Clock, now: number): Clock {
  return { ...clock, endsAt: null, left: timeLeft(clock, now) }
}

export function carryOn(clock: Clock, now: number): Clock {
  return clock.endsAt === null ? { ...clock, endsAt: now + clock.left } : clock
}

/** The picture only starts again from full if the extra minute wouldn't fit in it. */
export function addMinute(clock: Clock, now: number): Clock {
  const before = timeLeft(clock, now)
  const left = before + MINUTE
  const total = before === 0 ? MINUTE : Math.max(clock.total, left)
  const paused = clock.endsAt === null && before > 0
  return { total, left, endsAt: paused ? null : now + left }
}

/** The last quarter, up to two minutes, is when students are told it's nearly over. */
export const nearlyAt = (clock: Clock) => Math.min(clock.total / 4, 2 * MINUTE)

export type Phase = 'going' | 'nearly' | 'done'

export function phaseOf(clock: Clock, now: number): Phase {
  const left = timeLeft(clock, now)
  if (left === 0) return 'done'
  return left <= nearlyAt(clock) ? 'nearly' : 'going'
}

/** Rounds up, so "1 min" never shows when there's more than that to go. */
export function describeLeft(left: number, style: 'minutes' | 'seconds'): string {
  if (style === 'seconds') {
    const seconds = Math.ceil(left / 1000)
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  }
  return left < MINUTE ? 'Less than 1 min' : `${Math.ceil(left / MINUTE)} min`
}

/**
 * How far through the timer each whole minute falls, from 0 to 1. Counted back from the end, so they
 * stay on whole minutes to go. Short timers get one for every 15 seconds, and long ones for every five minutes.
 */
export function minuteMarks(total: number): number[] {
  const minutes = total / MINUTE
  const step = minutes <= 3 ? 0.25 : minutes <= 30 ? 1 : 5
  return Array.from({ length: Math.ceil(minutes / step) }, (_, i) => 1 - (i * step) / minutes)
}

/** One block is a minute, unless that gives too few to watch or too many to count. */
export function blockLength(total: number): number {
  if (total <= 3 * MINUTE) return MINUTE / 4
  return total <= 30 * MINUTE ? MINUTE : 5 * MINUTE
}

export function describeBlock(total: number): string {
  const length = blockLength(total)
  if (length < MINUTE) return 'Each block is 15 seconds'
  return length === MINUTE ? 'Each block is 1 minute' : 'Each block is 5 minutes'
}

/** How full each block is, from 0 to 1. The last one empties first, so what's left can be counted from the start. */
export function blocks(total: number, left: number): number[] {
  const length = blockLength(total)
  return Array.from({ length: Math.ceil(total / length) }, (_, i) => Math.min(Math.max(left / length - i, 0), 1))
}
