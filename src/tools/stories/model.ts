import { assetId, list, nullable, record, text, uuid, whole, type Infer } from '../../storage/check.ts'
import type { Model } from '../model.ts'

const shape = record({
  pages: list(
    record({
      id: uuid,
      sentence: text(2_000),
      image: nullable(assetId),
      arasaacId: nullable(whole(1, 10_000_000)),
    }),
    100,
  ),
})

export type StoryData = Infer<typeof shape>

export const storyModel: Model<StoryData> = {
  check: shape,
  assetIds: (data) => data.pages.map((p) => p.image),
}
