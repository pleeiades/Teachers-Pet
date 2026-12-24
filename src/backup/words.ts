import { WORDS } from './wordlist.ts'

/** Five words from about 1,000 give 50 bits, on top of the slow key derivation. */
export function suggestWords(count = 5): string {
  return Array.from({ length: count }, () => WORDS[randomBelow(WORDS.length)]).join(' ')
}

/** Redraws numbers past the last full multiple, so every word is equally likely. */
function randomBelow(limit: number): number {
  const ceiling = Math.floor(2 ** 32 / limit) * limit
  for (;;) {
    const [value] = crypto.getRandomValues(new Uint32Array(1))
    if (value! < ceiling) return value! % limit
  }
}
