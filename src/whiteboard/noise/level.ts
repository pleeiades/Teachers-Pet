/**
 * Turns loudness into what the class sees. It works on one number at a time and
 * never touches sound. Nothing here is saved: it's gone when the page closes.
 */

export const VOICES = {
  silent: 'Silent',
  whispers: 'Whispers',
  talking: 'Table talk',
} as const
export type Voice = keyof typeof VOICES

/** How far along the bar each kind of voice may go. */
export const LIMITS: Record<Voice, number> = { silent: 0.3, whispers: 0.45, talking: 0.65 }

export interface NoiseSettings {
  voice: Voice
  /** Decibels added to what the microphone hears, because every microphone and room is different. */
  boost: number
}
export const BOOST_RANGE = 24
export const STARTING_SETTINGS: NoiseSettings = { voice: 'whispers', boost: 0 }

/** Decibels below the loudest sound the microphone can report, so 0 is the top. Silence is -Infinity. */
export function loudness(samples: Float32Array): number {
  let total = 0
  for (const sample of samples) total += sample * sample
  return 10 * Math.log10(total / samples.length)
}

const QUIETEST = -65
const LOUDEST = -15

/** Where a loudness sits on the bar, from 0 to 1. */
export function barPosition(decibels: number, boost: number): number {
  return Math.min(1, Math.max(0, (decibels + boost - QUIETEST) / (LOUDEST - QUIETEST)))
}

/** calm: well under the limit. close: nearly at it. loud: over it. */
export type Mood = 'calm' | 'close' | 'loud'

export interface Meter {
  /** The smoothed bar position. */
  level: number
  mood: Mood
  /** Seconds the level has been asking for a different mood. */
  waiting: number
  /** Seconds spent at or under the limit. It stops while the room is loud, and never goes down. */
  quietSeconds: number
}

export const newMeter = (): Meter => ({ level: 0, mood: 'calm', waiting: 0, quietSeconds: 0 })

const CLOSE = 0.1
export const MOST_LILIES = 10
/** One opens for each quiet minute. */
export const lilies = (meter: Meter) => Math.min(MOST_LILIES, Math.floor(meter.quietSeconds / 60))

/** Rising takes a second, so a cough or a dropped pencil doesn't count. Settling takes longer, so it doesn't flicker. */
const RISE_AFTER = 1
const SETTLE_AFTER = 2.5

const rank: Record<Mood, number> = { calm: 0, close: 1, loud: 2 }

export function nextMeter(meter: Meter, heard: number, limit: number, seconds: number): Meter {
  const speed = heard > meter.level ? 0.35 : 0.5
  const level = meter.level + (heard - meter.level) * (1 - Math.exp(-seconds / speed))
  const wanted: Mood = level > limit ? 'loud' : level > limit - CLOSE ? 'close' : 'calm'
  const waiting = wanted === meter.mood ? 0 : meter.waiting + seconds
  const enough = rank[wanted] > rank[meter.mood] ? RISE_AFTER : SETTLE_AFTER
  const changes = waiting >= enough
  const mood = changes ? wanted : meter.mood
  return {
    level,
    mood,
    waiting: changes ? 0 : waiting,
    quietSeconds: meter.quietSeconds + (mood === 'loud' ? 0 : seconds),
  }
}
