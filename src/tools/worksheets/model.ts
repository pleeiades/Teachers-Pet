import { CheckError, assetId, list, number, oneOf, record, uuid, whole, type Infer } from '../../storage/check.ts'
import type { Model } from '../model.ts'

export const SYMBOLS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '−', '×', '÷', '='] as const

const shape = record({
  /** Each page is a flat picture. The teacher's original file is never kept. */
  pages: list(
    record({ image: assetId, width: whole(1, 10_000), height: whole(1, 10_000) }),
    50,
  ),
  /** Height of a symbol as a share of the page's width, so it looks the same on any screen. */
  symbolSize: number(0.01, 0.5),
  marks: list(
    record({
      id: uuid,
      page: whole(0, 49),
      symbol: oneOf(SYMBOLS),
      /** Centre of the symbol, from 0 to 1 across and down the page. */
      x: number(0, 1),
      y: number(0, 1),
    }),
    5_000,
  ),
})

export type WorksheetData = Infer<typeof shape>

export const worksheetModel: Model<WorksheetData> = {
  check(value, path) {
    const data = shape(value, path)
    if (data.marks.some((mark) => mark.page >= data.pages.length)) {
      throw new CheckError(`${path}.marks`, 'is on a page that does not exist')
    }
    return data
  },
  assetIds: (data) => data.pages.map((p) => p.image),
}
