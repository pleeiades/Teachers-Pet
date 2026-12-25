import { readList } from '../topics/words.ts'
import { MAX_WORD, MAX_WORDS } from './model.ts'

/** Reads the words for the Words keypad. Capitals matter here, so "Is" and "is" are both kept. */
export function readWords(typed: string): { words: string[]; left: string[] } {
  const all = [...new Set(readList(typed))]
  const short = all.filter((word) => word.length <= MAX_WORD)
  return {
    words: short.slice(0, MAX_WORDS),
    left: [...all.filter((word) => word.length > MAX_WORD), ...short.slice(MAX_WORDS)],
  }
}
