import { useSyncExternalStore } from 'react'
import { allowSound, bookChime } from './chime.ts'
import { nearlyAt, timeLeft, type Clock } from './clock.ts'

export type PictureName = 'circle' | 'blocks' | 'echidna' | 'sunset'

/** Choices remembered for next time. */
export interface TimerChoices {
  minutes: number
  picture: PictureName
  numbers: 'minutes' | 'seconds' | 'none'
  sound: 'chime' | 'none'
}

export const FIRST_CHOICES: TimerChoices = { minutes: 10, picture: 'circle', numbers: 'minutes', sound: 'chime' }

export interface RunningTimer extends TimerChoices {
  clock: Clock
  /** What the class is doing now, and what comes after. Either can be empty. */
  now: string
  next: string
}

/**
 * The timer lives outside the page, so it keeps going while the teacher uses another tool. This tab
 * also keeps a copy, in case the browser reloads it. Closing the tab forgets both.
 */
const KEY = 'timer'

let timer: RunningTimer | null = read()
let booked: (() => void)[] = []
const listeners = new Set<() => void>()

function read(): RunningTimer | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as RunningTimer | null
  } catch {
    return null
  }
}

export function setTimer(next: RunningTimer | null): void {
  timer = next
  try {
    if (next) sessionStorage.setItem(KEY, JSON.stringify(next))
    else sessionStorage.removeItem(KEY)
  } catch {
    // Without the copy, a reload loses the timer. It still runs.
  }
  bookChimes()
  listeners.forEach((listener) => listener())
}

function bookChimes() {
  booked.forEach((cancel) => cancel())
  booked = []
  if (!timer || timer.sound === 'none' || timer.clock.endsAt === null) return
  const left = timeLeft(timer.clock, Date.now())
  const warning = left - nearlyAt(timer.clock)
  if (warning > 0) booked.push(bookChime('nearly', warning))
  if (left > 0) booked.push(bookChime('done', left))
}

// The audio clock stops while a device sleeps, so the chimes are booked again when it wakes.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !timer) return
  allowSound()
  bookChimes()
})

// After a reload, sound needs a new press before it's allowed.
if (timer) {
  addEventListener(
    'pointerdown',
    () => {
      allowSound()
      bookChimes()
    },
    { once: true },
  )
}

export function useTimer(): RunningTimer | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => timer,
  )
}
