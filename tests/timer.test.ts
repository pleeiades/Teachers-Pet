import { describe, expect, it } from 'vitest'
import {
  addMinute,
  blocks,
  carryOn,
  describeLeft,
  MINUTE,
  minuteMarks,
  pause,
  phaseOf,
  startClock,
  timeLeft,
} from '../src/whiteboard/timer/clock.ts'
import { spotOnTrail } from '../src/whiteboard/timer/trail.ts'

const START = 1_000_000

describe('the timer’s clock', () => {
  it('counts down to a fixed end and stops there', () => {
    const clock = startClock(10, START)
    expect(timeLeft(clock, START + 4 * MINUTE)).toBe(6 * MINUTE)
    expect(timeLeft(clock, START + 99 * MINUTE)).toBe(0)
  })

  it('never shows more than a full picture if the device’s clock is put back', () => {
    expect(timeLeft(startClock(10, START), START - 60 * MINUTE)).toBe(10 * MINUTE)
  })

  it('keeps what was left through a pause', () => {
    const paused = pause(startClock(10, START), START + 4 * MINUTE)
    expect(timeLeft(paused, START + 50 * MINUTE)).toBe(6 * MINUTE)
    const going = carryOn(paused, START + 50 * MINUTE)
    expect(timeLeft(going, START + 51 * MINUTE)).toBe(5 * MINUTE)
  })

  it('says it’s nearly over for the last quarter, up to two minutes', () => {
    const short = startClock(4, START)
    expect(phaseOf(short, START + 2.9 * MINUTE)).toBe('going')
    expect(phaseOf(short, START + 3 * MINUTE)).toBe('nearly')
    const long = startClock(30, START)
    expect(phaseOf(long, START + 27.9 * MINUTE)).toBe('going')
    expect(phaseOf(long, START + 28 * MINUTE)).toBe('nearly')
    expect(phaseOf(long, START + 30 * MINUTE)).toBe('done')
  })

  it('adds a minute while going, paused or finished', () => {
    const clock = startClock(10, START)
    const later = START + 4 * MINUTE
    expect(addMinute(clock, later)).toMatchObject({ total: 10 * MINUTE, endsAt: later + 7 * MINUTE })
    expect(addMinute(clock, START)).toMatchObject({ total: 11 * MINUTE })
    expect(addMinute(pause(clock, later), later)).toMatchObject({ endsAt: null, left: 7 * MINUTE })
    const over = START + 12 * MINUTE
    expect(addMinute(clock, over)).toMatchObject({ total: MINUTE, endsAt: over + MINUTE })
  })
})

describe('what the class sees', () => {
  it('describes what’s left, rounding up', () => {
    expect(describeLeft(10 * MINUTE, 'minutes')).toBe('10 min')
    expect(describeLeft(9 * MINUTE + 1, 'minutes')).toBe('10 min')
    expect(describeLeft(MINUTE, 'minutes')).toBe('1 min')
    expect(describeLeft(MINUTE - 1, 'minutes')).toBe('Less than 1 min')
    expect(describeLeft(9.05 * MINUTE, 'seconds')).toBe('9:03')
    expect(describeLeft(0, 'seconds')).toBe('0:00')
  })

  it('empties the last block first', () => {
    expect(blocks(5 * MINUTE, 3.5 * MINUTE)).toEqual([1, 1, 1, 0.5, 0])
    expect(blocks(MINUTE, MINUTE)).toHaveLength(4)
    expect(blocks(30 * MINUTE, 0)).toHaveLength(30)
    expect(blocks(45 * MINUTE, 45 * MINUTE)).toHaveLength(9)
  })

  it('marks whole minutes to go, even after a part minute is added', () => {
    expect(minuteMarks(4 * MINUTE)).toEqual([1, 0.75, 0.5, 0.25])
    expect(minuteMarks(2.5 * MINUTE)).toHaveLength(10)
    expect(minuteMarks(4.5 * MINUTE)[1]).toBeCloseTo(3.5 / 4.5)
  })

  it('walks the echidna the whole trail without a jump', () => {
    const steps = Array.from({ length: 1001 }, (_, i) => spotOnTrail(i / 1000))
    const strides = steps.slice(1).map((spot, i) => Math.hypot(spot.x - steps[i]!.x, spot.y - steps[i]!.y))
    expect(Math.max(...strides) - Math.min(...strides)).toBeLessThan(0.01)
    expect([0, 0.5, 1].map((gone) => spotOnTrail(gone).facing)).toEqual(['right', 'left', 'right'])
  })
})
