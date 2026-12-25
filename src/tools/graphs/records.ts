import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../storage/db.ts'
import { changeItem, createItem, listItems, renameItem } from '../../storage/items.ts'
import { findOrAddStudent, renameStudent, tidyName } from '../../storage/students.ts'
import type { Item } from '../../storage/types.ts'
import type { Day } from './days.ts'
import { graphModel, type GraphData } from './model.ts'

/** The two kinds of score, named as they are in the saved data. */
export type ScoreList = 'progressPoints' | 'benchmarks'
export type Score = GraphData['progressPoints'][number]

export const SCORE_NAMES: Record<ScoreList, string> = {
  progressPoints: 'Progress check',
  benchmarks: 'Benchmark',
}

export interface NamedGraph {
  item: Item<'graph'>
  /** The student's name, or "No student" for a restored graph that isn't linked to one. */
  name: string
}

const compare = new Intl.Collator('en-AU', { numeric: true, sensitivity: 'base' }).compare

export async function listGraphs(): Promise<NamedGraph[]> {
  const [items, students] = await Promise.all([listItems('graph'), db.students.toArray()])
  const names = new Map(students.map((student) => [student.id, student.name]))
  return items
    .map((item) => ({ item, name: names.get(item.studentId ?? '') ?? 'No student' }))
    .sort((a, b) => compare(a.name, b.name) || compare(a.item.data.measure, b.item.data.measure))
}

export const useGraphs = () => useLiveQuery(listGraphs)

/** Group names in order. The empty name, for graphs in no group, comes last. */
export function groupNames(graphs: NamedGraph[]): string[] {
  const names = [...new Set(graphs.map(({ item }) => item.data.group))]
  return names.sort((a, b) => Number(a === '') - Number(b === '') || compare(a, b))
}

export const byDate = <T extends { date: Day }>(entries: readonly T[]): T[] =>
  [...entries].sort((a, b) => a.date.localeCompare(b.date))

interface NewGraphDetails {
  names: string[]
  measure: string
  group: string
}

/** Makes a graph for each name. A name already on this device links to that student. */
export function createGraphs({ names, measure, group }: NewGraphDetails): Promise<string[]> {
  return db.transaction('rw', db.items, db.students, async () => {
    const ids: string[] = []
    for (const name of names) {
      const student = await findOrAddStudent(name)
      const data: GraphData = {
        measure,
        group,
        xAxisLabel: 'Date',
        yAxisLabel: 'Score',
        yAxisMin: null,
        yAxisMax: null,
        benchmarks: [],
        progressPoints: [],
        goalLine: null,
        phaseLines: [],
      }
      const item = await createItem({ kind: 'graph', title: measure, studentId: student.id, data })
      ids.push(item.id)
    }
    return ids
  })
}

/** Checked before saving, because a backup holding a bad value couldn't be restored. */
export function editGraph(id: string, change: (data: GraphData) => GraphData): Promise<void> {
  return changeItem(id, 'graph', (data) => graphModel.check(change(data), 'graph'))
}

/** The graph's title follows the skill until the teacher gives it a title of its own. */
export function renameMeasure(id: string, measure: string): Promise<void> {
  return db.transaction('rw', db.items, async () => {
    const item = await db.items.get(id)
    if (item?.kind !== 'graph') return
    await editGraph(id, (data) => ({ ...data, measure }))
    if (item.title === item.data.measure) await renameItem(id, measure)
  })
}

export function nameStudent(item: Item<'graph'>, name: string): Promise<void> {
  if (item.studentId) return renameStudent(item.studentId, name)
  return db.transaction('rw', db.items, db.students, async () => {
    if (!tidyName(name)) return
    const student = await findOrAddStudent(name)
    await db.items.update(item.id, { studentId: student.id, updatedAt: Date.now() })
  })
}

export function renameGroup(ids: string[], group: string): Promise<void> {
  return changeAll(ids, (data) => ({ ...data, group }))
}

async function changeAll(ids: string[], change: (data: GraphData) => GraphData): Promise<void> {
  await db.transaction('rw', db.items, async () => {
    for (const id of ids) await editGraph(id, change)
  })
}

export const scoreOn = (data: GraphData, list: ScoreList, date: Day): Score | undefined =>
  data[list].findLast((score) => score.date === date)

/** Sets the one score a group sheet shows for a day. null takes it away. */
export function setScoreOn(id: string, list: ScoreList, date: Day, value: number | null): Promise<void> {
  return editGraph(id, (data) => {
    const saved = scoreOn(data, list, date)
    if (value === null) return { ...data, [list]: data[list].filter((score) => score !== saved) }
    if (!saved) {
      return { ...data, [list]: [...data[list], { id: crypto.randomUUID(), date, score: value, label: '' }] }
    }
    return { ...data, [list]: data[list].map((score) => (score === saved ? { ...score, score: value } : score)) }
  })
}

export class DayTakenError extends Error {}

/** For scores entered under the wrong day. Stops if that would mix them with scores already there. */
export function moveScores(ids: string[], list: ScoreList, from: Day, to: Day): Promise<void> {
  return changeAll(ids, (data) => {
    if (!scoreOn(data, list, from)) return data
    if (scoreOn(data, list, to)) throw new DayTakenError()
    return { ...data, [list]: data[list].map((score) => (score.date === from ? { ...score, date: to } : score)) }
  })
}

/** Adds or replaces a score from the graph's own page. It may change from one kind to the other. */
export function saveScore(id: string, list: ScoreList, score: Score): Promise<void> {
  return editGraph(id, (data) => {
    const others = removeScore(data, score.id)
    return { ...others, [list]: [...others[list], score] }
  })
}

export const removeScore = (data: GraphData, scoreId: string): GraphData => ({
  ...data,
  benchmarks: data.benchmarks.filter((score) => score.id !== scoreId),
  progressPoints: data.progressPoints.filter((score) => score.id !== scoreId),
})

/** The latest score of either kind. */
export const latestScore = (data: GraphData): Score | undefined =>
  byDate([...data.benchmarks, ...data.progressPoints]).at(-1)
