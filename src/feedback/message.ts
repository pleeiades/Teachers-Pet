import { KINDS, type Kind } from '../tools/models.ts'

/**
 * What a teacher can send, and the only things that are ever sent. The server
 * uses this file too, so both sides agree on the rules.
 */
export interface FeedbackMessage {
  type: FeedbackType
  about: Kind | 'app'
  text: string
}

export const FEEDBACK_TYPES = ['idea', 'problem', 'other'] as const
export type FeedbackType = (typeof FEEDBACK_TYPES)[number]
export const LONGEST_MESSAGE = 2000

/** Returns a clean copy with nothing extra in it, or null if it isn't a message we accept. */
export function checkMessage(value: unknown): FeedbackMessage | null {
  if (typeof value !== 'object' || value === null) return null
  const { type, about, text } = value as Record<string, unknown>
  if (typeof text !== 'string') return null
  const tidy = text.trim()
  if (tidy === '' || tidy.length > LONGEST_MESSAGE) return null
  const knownType = FEEDBACK_TYPES.find((t) => t === type)
  const knownAbout = about === 'app' ? about : KINDS.find((k) => k === about)
  return knownType && knownAbout ? { type: knownType, about: knownAbout, text: tidy } : null
}
