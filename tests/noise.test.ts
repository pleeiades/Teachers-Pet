import { expect, test } from 'vitest'
import { barPosition, lilies, LIMITS, loudness, newMeter, nextMeter, type Meter } from '../src/whiteboard/noise/level.ts'

const FRAME = 1 / 60

function hear(meter: Meter, heard: number, seconds: number, limit = LIMITS.whispers): Meter {
  for (let frame = 0; frame < seconds * 60; frame++) meter = nextMeter(meter, heard, limit, FRAME)
  return meter
}

test('loudness is measured from the samples', () => {
  expect(loudness(new Float32Array(64).fill(1))).toBeCloseTo(0)
  expect(loudness(new Float32Array(64).fill(-0.1))).toBeCloseTo(-20)
  expect(loudness(new Float32Array(64))).toBe(-Infinity)
})

test('the bar stays between empty and full, and sensitivity moves it', () => {
  expect(barPosition(-200, 0)).toBe(0)
  expect(barPosition(0, 0)).toBe(1)
  expect(barPosition(-40, 0)).toBeCloseTo(0.5)
  expect(barPosition(-40, 10)).toBeCloseTo(0.7)
})

test('a cough doesn’t send the platypus away, but a loud room does', () => {
  const calm = hear(newMeter(), 0.1, 5)
  expect(calm.mood).toBe('calm')
  let coughed = hear(calm, 1, 0.4)
  for (let i = 0; i < 180; i++) {
    coughed = nextMeter(coughed, 0.1, LIMITS.whispers, FRAME)
    expect(coughed.mood).toBe('calm')
  }
  expect(hear(calm, 0.8, 3).mood).toBe('loud')
})

test('it comes back once the room settles, without flickering at the limit', () => {
  const loud = hear(newMeter(), 0.8, 3)
  expect(hear(loud, 0.1, 1).mood).toBe('loud')
  expect(hear(loud, 0.1, 6).mood).toBe('calm')
})

test('a lily opens for each quiet minute, and noise never takes one away', () => {
  const quiet = hear(newMeter(), 0.1, 125)
  expect(lilies(quiet)).toBe(2)
  const loud = hear(quiet, 0.9, 120)
  expect(loud.mood).toBe('loud')
  expect(lilies(loud)).toBe(2)
  expect(lilies(hear(loud, 0.1, 1200))).toBe(10)
})
