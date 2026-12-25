import type { GraphData } from './model.ts'
import type { NamedGraph } from './records.ts'

/** One group's scores for one skill, entered together. */
export interface Sheet {
  key: string
  name: string
  graphs: NamedGraph[]
}

type SheetFields = Pick<GraphData, 'group' | 'measure'>

const keyOf = ({ group, measure }: SheetFields) => JSON.stringify([group, measure])

export function sheetsFrom(graphs: NamedGraph[]): Sheet[] {
  const sheets = new Map<string, Sheet>()
  for (const graph of graphs) {
    const { group, measure } = graph.item.data
    const key = keyOf(graph.item.data)
    const sheet = sheets.get(key) ?? { key, name: `${group || 'Not in a group'}: ${measure}`, graphs: [] }
    sheet.graphs.push(graph)
    sheets.set(key, sheet)
  }
  return [...sheets.values()].sort((a, b) => a.name.localeCompare(b.name, 'en-AU', { numeric: true }))
}

/** Remembered here and not in the page's address, because a group's name could identify students. */
let chosen: string | null = null

export const chooseSheet = (fields: SheetFields) => {
  chosen = keyOf(fields)
}
export const chosenSheet = () => chosen
