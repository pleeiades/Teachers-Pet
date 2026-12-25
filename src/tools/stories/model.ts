import { CheckError, assetId, list, nullable, oneOf, record, text, uuid, whole, type Check, type Infer } from '../../storage/check.ts'
import type { Model } from '../model.ts'

/**
 * A story counts as sensitive student information. It can name or show a child,
 * and having one often implies a disability. `sensitivity.ts` keeps it from syncing.
 */

export const MAX_PAGES = 100

const yesNo: Check<boolean> = (value, path) => {
  if (typeof value !== 'boolean') throw new CheckError(path, 'is not yes or no')
  return value
}

const page = record({
  id: uuid,
  sentence: text(2_000),
  image: nullable(assetId),
  /** ARASAAC's number for the picture, kept for credit. */
  arasaacId: nullable(whole(1, 10_000_000)),
})

/** Saved with the story, so a page printed again later matches the rest. */
const layout = record({
  perSheet: oneOf(['one', 'two', 'four']),
  textSize: oneOf(['medium', 'large', 'extra-large']),
  lettering: oneOf(['plain', 'handwriting']),
  titlePage: yesNo,
})

const shape = record({ pages: list(page, MAX_PAGES), layout })

export type StoryData = Infer<typeof shape>
export type StoryPage = StoryData['pages'][number]
export type StoryLayout = StoryData['layout']

export const storyModel: Model<StoryData> = {
  check: shape,
  assetIds: (data) => data.pages.map((p) => p.image),
}
