import { CheckError, assetId, list, nullable, number, oneOf, optional, record, text, uuid, whole, type Infer } from '../../storage/check.ts'
import type { Model } from '../model.ts'

export const KEYPADS = ['maths', 'letters', 'words', 'pictures', 'ticks'] as const
export const MAX_WORD = 40
export const MAX_WORDS = 60
export const MAX_PICTURES = 40
export const MAX_PAGES = 50
export const MAX_MARKS = 5_000
/** Height of a digit as a share of the page's width, so it looks the same on any screen. */
const symbolSize = number(0.01, 0.5)

const picture = record({
  image: assetId,
  /** ARASAAC's number for it, kept for credit. Null for the teacher's own. */
  arasaacId: nullable(whole(1, 10_000_000)),
})

const look = record({
  /** What a student can place. The keypad shows them in this order. */
  keypads: list(oneOf(KEYPADS), KEYPADS.length),
  /** For the Words keypad. */
  words: list(text(MAX_WORD), MAX_WORDS),
  /** For the Pictures keypad. Missing from worksheets made before it existed. */
  pictures: optional(list(record({ name: text(MAX_WORD), picture }), MAX_PICTURES)),
  font: oneOf(['andika', 'handwriting', 'comic', 'typed']),
  colour: oneOf(['blue', 'black', 'red', 'green', 'purple']),
})

const shape = record({
  /** Each page is a flat picture. The teacher's original file is never kept. */
  pages: list(
    record({ image: assetId, width: whole(1, 10_000), height: whole(1, 10_000) }),
    MAX_PAGES,
  ),
  /** The size chosen for the next symbol. */
  symbolSize,
  marks: list(
    record({
      id: uuid,
      page: whole(0, MAX_PAGES - 1),
      /** A digit, letter, whole word or one of the shapes in look.ts. For a picture, it's the picture's name. */
      symbol: text(MAX_WORD),
      picture: optional(picture),
      /** Centre of the symbol, from 0 to 1 across and down the page. */
      x: number(0, 1),
      y: number(0, 1),
      size: symbolSize,
    }),
    MAX_MARKS,
  ),
  /** Missing from worksheets made before there was a choice. They keep FIRST_LOOK. */
  look: optional(look),
})

export type WorksheetData = Infer<typeof shape>
export type WorksheetPage = WorksheetData['pages'][number]
export type Look = Infer<typeof look>
export type NamedPicture = NonNullable<Look['pictures']>[number]
/** Something that can be placed. A mark is one of these with a position and size. */
export type Stamp = Pick<Mark, 'symbol' | 'picture'>
export type Mark = WorksheetData['marks'][number]

export const worksheetModel: Model<WorksheetData> = {
  check(value, path) {
    const data = shape(value, path)
    if (data.marks.some((mark) => mark.page >= data.pages.length)) {
      throw new CheckError(`${path}.marks`, 'is on a page that does not exist')
    }
    if (data.look?.keypads.length === 0) throw new CheckError(`${path}.look.keypads`, 'is empty')
    return data
  },
  assetIds: (data) => [
    ...data.pages.map((page) => page.image),
    ...(data.look?.pictures ?? []).map(({ picture }) => picture.image),
    // A picture stays on the page after it's taken off the keypad.
    ...data.marks.map((mark) => mark.picture?.image ?? null),
  ],
}
