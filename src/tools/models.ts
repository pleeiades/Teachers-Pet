import { boardModel, type BoardData } from './boards/model.ts'
import { graphModel, type GraphData } from './graphs/model.ts'
import type { Model } from './model.ts'
import { storyModel, type StoryData } from './stories/model.ts'
import { worksheetModel, type WorksheetData } from './worksheets/model.ts'

export interface DataByKind {
  board: BoardData
  worksheet: WorksheetData
  graph: GraphData
  story: StoryData
}

export type Kind = keyof DataByKind

export const KINDS = ['board', 'worksheet', 'graph', 'story'] as const satisfies readonly Kind[]

const models: { [K in Kind]: Model<DataByKind[K]> } = {
  board: boardModel,
  worksheet: worksheetModel,
  graph: graphModel,
  story: storyModel,
}

export function modelFor<K extends Kind>(kind: K): Model<DataByKind[K]> {
  return models[kind]
}

export function assetIdsIn<K extends Kind>(kind: K, data: DataByKind[K]): string[] {
  const ids = modelFor(kind).assetIds(data)
  return [...new Set(ids.filter((id) => id !== null))]
}
