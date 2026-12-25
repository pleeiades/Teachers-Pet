import { CheckError, assetId, list, nullable, record, text, whole, type Infer } from '../../storage/check.ts'
import type { Model } from '../model.ts'

const cell = record({
  word: text(80),
  image: nullable(assetId),
  /** A recorded library voice. Without one, the device's own voice reads the word. */
  sound: nullable(assetId),
  /** ARASAAC's number for the picture, kept for credit. */
  arasaacId: nullable(whole(1, 10_000_000)),
})

const shape = record({
  rows: whole(1, 8),
  cols: whole(1, 8),
  /** Left to right, top to bottom. Always rows × cols long. */
  cells: list(cell, 64),
})

export type BoardData = Infer<typeof shape>

export const boardModel: Model<BoardData> = {
  check(value, path) {
    const data = shape(value, path)
    if (data.cells.length !== data.rows * data.cols) {
      throw new CheckError(`${path}.cells`, 'does not fill the grid')
    }
    return data
  },
  assetIds: (data) => data.cells.flatMap((c) => [c.image, c.sound]),
}
