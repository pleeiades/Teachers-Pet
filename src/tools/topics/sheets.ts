import type { PrintChoices, TopicData, TopicWord, WorksheetKind } from './model.ts'
import { withGap } from './words.ts'

export type Printable = 'cards' | 'wall' | 'worksheets'

export interface Card {
  word: string | null
  image: string | null
}

/** What goes on each A4 page, before anything is drawn. */
export type SheetPage = { credit: boolean } & (
  | { kind: 'cards'; size: PrintChoices['cardSize']; cards: Card[] }
  | { kind: 'wall'; words: TopicWord[] }
  /** `order` is the words, mixed up so none is level with its own picture. */
  | { kind: 'match'; words: TopicWord[]; order: string[] }
  | { kind: 'trace'; words: TopicWord[] }
  | { kind: 'write'; words: TopicWord[]; box: string[] }
  | { kind: 'gaps'; sentences: string[]; first: number; box: string[] }
  | { kind: 'own'; words: TopicWord[] }
)

export const CARDS_PER_PAGE = { large: 4, small: 8 } as const
export const MOST = { wall: 4, match: 6, trace: 6, write: 8, gaps: 5, own: 4 } as const

export function planPages(data: TopicData, what: Printable): SheetPage[] {
  const words = data.words.filter((entry) => entry.word.trim())
  if (what === 'cards') return cardPages(words, data.print)
  if (what === 'wall') {
    const sorted = [...words].sort((a, b) => a.word.localeCompare(b.word, 'en-AU'))
    return split(sorted, MOST.wall).map((some) => ({ kind: 'wall', words: some, credit: usesArasaac(some) }))
  }
  // Always in the same order, whichever was ticked first.
  const order: WorksheetKind[] = ['match', 'trace', 'write', 'sentences']
  return order.filter((kind) => data.print.worksheets.includes(kind)).flatMap((kind) => worksheet(words, kind))
}

/** Words that can't go on something that has been chosen, because they have no picture. */
export function needPictures(data: TopicData, what: Printable): TopicWord[] {
  const { cardStyle, worksheets } = data.print
  const matters =
    (what === 'cards' && cardStyle === 'apart') ||
    (what === 'worksheets' && (worksheets.includes('match') || worksheets.includes('write')))
  return matters ? data.words.filter((entry) => entry.word.trim() && !entry.image) : []
}

function cardPages(words: TopicWord[], { cardSize, cardStyle }: PrintChoices): SheetPage[] {
  const used = cardStyle === 'apart' ? words.filter((entry) => entry.image) : words
  const perWord = cardStyle === 'apart' ? 2 : 1
  return split(used, CARDS_PER_PAGE[cardSize] / perWord).map((some) => ({
    kind: 'cards',
    size: cardSize,
    cards: some.flatMap(({ word, image }): Card[] =>
      cardStyle === 'apart' ? [{ word: null, image }, { word, image: null }] : [{ word, image }],
    ),
    credit: usesArasaac(some),
  }))
}

function worksheet(words: TopicWord[], kind: WorksheetKind): SheetPage[] {
  const pictured = words.filter((entry) => entry.image)
  const names = (some: TopicWord[]) => some.map((entry) => entry.word)
  switch (kind) {
    case 'match':
      // One picture and one word is nothing to match.
      if (pictured.length < 2) return []
      return chunk(pictured, MOST.match).map((some) => ({
        kind,
        words: some,
        order: mixUp(names(some)),
        credit: usesArasaac(some),
      }))
    case 'trace':
      return chunk(words, MOST.trace).map((some) => ({ kind, words: some, credit: usesArasaac(some) }))
    case 'write':
      return chunk(pictured, MOST.write).map((some) => ({
        kind,
        words: some,
        box: mixUp(names(some)),
        credit: usesArasaac(some),
      }))
    case 'sentences': {
      const gaps = words.flatMap((entry) => {
        const sentence = withGap(entry)
        return sentence ? [{ word: entry.word, sentence }] : []
      })
      let first = 1
      const gapPages = chunk(gaps, MOST.gaps).map((some): SheetPage => {
        const page = {
          kind: 'gaps' as const,
          sentences: some.map((entry) => entry.sentence),
          first,
          box: mixUp(some.map((entry) => entry.word)),
          credit: false,
        }
        first += some.length
        return page
      })
      const rest = words.filter((entry) => !withGap(entry))
      return [
        ...gapPages,
        ...chunk(rest, MOST.own).map((some): SheetPage => ({ kind: 'own', words: some, credit: usesArasaac(some) })),
      ]
    }
  }
}

const usesArasaac = (words: TopicWord[]) => words.some((entry) => entry.image && entry.arasaacId !== null)

/** Fills each page in turn, for things that get cut up. */
function split<T>(all: T[], most: number): T[][] {
  return Array.from({ length: Math.ceil(all.length / most) }, (_, i) => all.slice(i * most, (i + 1) * most))
}

/** Shares things evenly between pages, so the last page never holds a single lonely word. */
export function chunk<T>(all: T[], most: number): T[][] {
  const pages = Math.ceil(all.length / most)
  return Array.from({ length: pages }, (_, i) =>
    all.slice(Math.round((i * all.length) / pages), Math.round(((i + 1) * all.length) / pages)),
  )
}

/**
 * Mixes words up so that none stays in its place. The same words always come out in
 * the same order, so the preview matches the print and a reprint matches both.
 */
export function mixUp(words: string[]): string[] {
  const mixed = [...words]
  let seed = 7
  for (const letter of words.join('|')) seed = (seed * 31 + letter.codePointAt(0)!) >>> 0
  // Only ever swapping with an earlier place moves every word (Sattolo's algorithm).
  for (let i = mixed.length - 1; i > 0; i--) {
    seed = (seed * 1_664_525 + 1_013_904_223) >>> 0
    const other = Math.floor((seed / 2 ** 32) * i)
    ;[mixed[i], mixed[other]] = [mixed[other]!, mixed[i]!]
  }
  return mixed
}

