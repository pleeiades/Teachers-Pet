import { MAX_WORD, MAX_WORDS, WORKSHEETS, type TopicData, type TopicWord } from './model.ts'

export const newTopic = (): TopicData => ({
  words: [],
  board: null,
  print: { lettering: 'plain', cardSize: 'large', cardStyle: 'together', worksheets: [...WORKSHEETS] },
})

/** Words are the same whatever their capitals, spaces or style of apostrophe. */
export const sameWord = (word: string) => word.trim().replace(/\s+/g, ' ').replace(/’/g, "'").toLowerCase()

/** Reads a typed or pasted list, with a word or phrase on each line or between commas. Drops numbering and bullets. */
export function readList(typed: string): string[] {
  return typed
    .split(/[\n\r,;\t]+/)
    .map((entry) => entry.replace(/^\s*(?:[-–•*]|\d+[.)](?!\d))\s*/, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

/** Adds words that aren't there yet. `left` holds any that are too long or don't fit in the topic. */
export function addWords(data: TopicData, typed: string[]): { data: TopicData; added: TopicWord[]; left: string[] } {
  const known = new Set(data.words.map((entry) => sameWord(entry.word)))
  const added: TopicWord[] = []
  const left: string[] = []
  for (const word of typed) {
    if (known.has(sameWord(word))) continue
    if (word.length > MAX_WORD || data.words.length + added.length >= MAX_WORDS) {
      left.push(word)
      continue
    }
    known.add(sameWord(word))
    added.push({ id: crypto.randomUUID(), word, image: null, arasaacId: null, sentence: '' })
  }
  return { data: { ...data, words: [...data.words, ...added] }, added, left }
}

export function editWord(data: TopicData, id: string, change: Partial<TopicWord>): TopicData {
  return { ...data, words: data.words.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)) }
}

export function removeWord(data: TopicData, id: string): TopicData {
  return { ...data, words: data.words.filter((entry) => entry.id !== id) }
}

export function putWordBack(data: TopicData, word: TopicWord, at: number): TopicData {
  if (data.words.length >= MAX_WORDS || data.words.some((entry) => entry.id === word.id)) return data
  return { ...data, words: data.words.toSpliced(at, 0, word) }
}

/** Marks where a gap goes. A private-use character, so it can't be typed by accident. */
export const GAP = '\uE000'

/** The sentence with its word taken out, or null if the word isn't in it. "cat" is not found in "catch". */
export function withGap({ word, sentence }: Pick<TopicWord, 'word' | 'sentence'>): string | null {
  if (!word.trim()) return null
  // One letter for one letter, so positions still match the original.
  const straight = (text: string) => text.replace(/’/g, "'")
  const wanted = straight(word.trim()).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])${wanted}(?![\\p{L}\\p{N}])`, 'giu')
  let result = ''
  let from = 0
  for (const match of straight(sentence).matchAll(pattern)) {
    result += sentence.slice(from, match.index + match[1]!.length) + GAP
    from = match.index + match[0].length
  }
  return from === 0 ? null : result + sentence.slice(from)
}
