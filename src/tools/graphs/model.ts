import { isoDate, list, nullable, number, record, text, uuid, type Infer } from '../../storage/check.ts'
import type { Model } from '../model.ts'

const score = number(-10_000, 10_000)
const point = record({ id: uuid, date: isoDate, score, label: text(80) })

const shape = record({
  measure: text(80),
  /** Graphs with the same group name are scored together. Empty means no group. */
  group: text(80),
  xAxisLabel: text(80),
  yAxisLabel: text(80),
  /** null means the graph chooses. */
  yAxisMin: nullable(score),
  yAxisMax: nullable(score),
  benchmarks: list(point, 1_000),
  /** Regular checks between benchmarks. */
  progressPoints: list(point, 1_000),
  goalLine: nullable(
    record({ startDate: isoDate, startScore: score, endDate: isoDate, endScore: score, label: text(80) }),
  ),
  /** Vertical lines that mark a change in teaching. */
  phaseLines: list(record({ id: uuid, date: isoDate, label: text(80) }), 100),
})

export type GraphData = Infer<typeof shape>

export const graphModel: Model<GraphData> = { check: shape, assetIds: () => [] }
