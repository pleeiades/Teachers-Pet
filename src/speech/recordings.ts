import type { PictureIndex } from '../library/search.ts'
import { AUSTRALIAN } from '../library/search.ts'
import { sha256 } from '../storage/assets.ts'
import { MORE_WORDS } from './moreWords.ts'
import { TWO_WAYS, type Way } from './twoWays.ts'

/** Words are the same whatever their capitals, spaces, apostrophes or closing punctuation. */
export function spokenAs(text: string): string {
  const simple = text
    .normalize('NFC')
    .replace(/[\u00ad\u200b]/g, '')
    .replace(/[’´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
  return simple.replace(/[\s.,!?]+$/, '')
}

/** Only sounds a voice can say. Leaves out lone symbols and letters English doesn't have. */
const sayable = (word: string) => /[a-z0-9]/.test(word) && !/^\P{ASCII}$/u.test(word)

/** Hungarian and other letter pairs, which an English voice would only guess at. */
const NOT_WORDS = new Set(['cs', 'dz', 'dzs', 'gy', 'ly', 'ny', 'sz', 'ty', 'zs'])

/** Every word that has a recording, with how it was first written. */
export function recordedWords(index: PictureIndex): Map<string, string> {
  const words = new Map<string, string>()
  const written = [
    ...index.pictures.flatMap(([, names]) => names.split('|')),
    ...Object.keys(AUSTRALIAN),
    ...MORE_WORDS,
    ...Object.keys(TWO_WAYS),
  ]
  for (const text of written) {
    const word = spokenAs(text)
    if (sayable(word) && !NOT_WORDS.has(word) && !words.has(word)) words.set(word, text)
  }
  return words
}

/** Names the file from the word, so the app needs no second list to find it. */
export async function recordingName(word: string, way?: Way): Promise<string> {
  const text = way ? `${word}/${way.id}` : word
  return (await sha256(new TextEncoder().encode(text))).slice(0, 24)
}

export function waysToSay(text: string): [Way, Way] | null {
  const word = spokenAs(text)
  return Object.hasOwn(TWO_WAYS, word) ? TWO_WAYS[word]! : null
}

export function wayFor(ways: [Way, Way], arasaacId: number | null): Way {
  return ways.find((way) => arasaacId !== null && way.pictures?.includes(arasaacId)) ?? ways[0]
}

let known: Promise<Map<string, string>> | undefined

/** The recording to use for a word, or null if there isn't one. The word is looked up on the device. */
export async function findRecording(text: string, arasaacId: number | null): Promise<string | null> {
  const word = spokenAs(text)
  if (!word) return null
  known ??= import('../library/pictures.json').then((file) => recordedWords(file.default as unknown as PictureIndex))
  // A failed load can be tried again.
  known.catch(() => (known = undefined))
  if (!(await known).has(word)) return null
  const ways = waysToSay(word)
  return recordingName(word, ways ? wayFor(ways, arasaacId) : undefined)
}
