import { assetId, list, nullable, oneOf, record, text, uuid, whole, type Infer } from '../../storage/check.ts'
import type { Model } from '../model.ts'

export const MAX_WORDS = 30
export const MAX_WORD = 40
export const MAX_SENTENCE = 150

/** From most support to least. Named for what the student does, never for a kind of student. */
export const WORKSHEETS = ['match', 'trace', 'write', 'sentences'] as const
export type WorksheetKind = (typeof WORKSHEETS)[number]

const word = record({
  id: uuid,
  word: text(MAX_WORD),
  image: nullable(assetId),
  /** ARASAAC's number for the picture, kept for credit. */
  arasaacId: nullable(whole(1, 10_000_000)),
  /** The teacher's own sentence using the word. The word becomes a gap on a worksheet. */
  sentence: text(MAX_SENTENCE),
})

const shape = record({
  words: list(word, MAX_WORDS),
  /**
   * The ALD board made from these words. It keeps this topic's own ID too, so a
   * copy of the topic doesn't change the original's board.
   */
  board: nullable(record({ id: uuid, topic: uuid })),
  /** What was last chosen for printing. */
  print: record({
    lettering: oneOf(['plain', 'handwriting']),
    cardSize: oneOf(['large', 'small']),
    cardStyle: oneOf(['together', 'apart']),
    worksheets: list(oneOf(WORKSHEETS), WORKSHEETS.length),
  }),
})

export type TopicData = Infer<typeof shape>
export type TopicWord = TopicData['words'][number]
export type PrintChoices = TopicData['print']

export const topicModel: Model<TopicData> = {
  check: shape,
  assetIds: (data) => data.words.map((entry) => entry.image),
}
