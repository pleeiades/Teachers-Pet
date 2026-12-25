import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { isoDate } from '../src/storage/check.ts'
import { db } from '../src/storage/db.ts'
import { deleteItem, getItem, recentItems } from '../src/storage/items.ts'
import { isStudentRecord } from '../src/storage/sensitivity.ts'
import { describeLatest } from '../src/tools/graphs/describe.ts'
import { today } from '../src/tools/graphs/days.ts'
import { readScore } from '../src/tools/graphs/fields.tsx'
import { dateTicks, scoreScale, stackLabels } from '../src/tools/graphs/layout.ts'
import { graphModel, type GraphData } from '../src/tools/graphs/model.ts'
import { readNames, repeatedName } from '../src/tools/graphs/NewGraphs.tsx'
import { fileName, wrapJpeg } from '../src/tools/graphs/pdf.ts'
import {
  createGraphs,
  editGraph,
  listGraphs,
  moveScores,
  nameStudent,
  renameMeasure,
  saveScore,
  scoreOn,
  setScoreOn,
} from '../src/tools/graphs/records.ts'
import { sheetsFrom } from '../src/tools/graphs/sheets.ts'

const DAY_1 = '2026-10-05'
const DAY_2 = '2026-10-12'
const measure = 'Letter sounds'
const group = 'Purple group'

const dataOf = async (id: string) => (await getItem(id))!.data as GraphData
const make = (names: string[], over = {}) => createGraphs({ names, measure, group, ...over })
const point = (date: string, score: number) => ({ id: crypto.randomUUID(), date, score, label: '' })

beforeEach(() => Promise.all(db.tables.map((table) => table.clear())))

describe('students and groups', () => {
  it('makes a graph each, and links a known name to the same student', async () => {
    await make(['Student A', 'Student B'])
    await make([' student  a '], { measure: 'Letter names' })
    expect(await db.students.count()).toBe(2)
    expect((await listGraphs()).map((g) => `${g.name}: ${g.item.data.measure}`)).toEqual([
      'Student A: Letter names',
      'Student A: Letter sounds',
      'Student B: Letter sounds',
    ])
  })

  it('never puts the name in the work itself', async () => {
    const [id] = await make(['Student A'])
    expect(JSON.stringify(await getItem(id!))).not.toContain('Student A')
  })

  it('renames a student on all of their graphs', async () => {
    const [id] = await make(['Student A'])
    await make(['Student A'], { measure: 'Letter names' })
    await nameStudent((await listGraphs()).find((g) => g.item.id === id)!.item, 'Student Z')
    expect((await listGraphs()).map((g) => g.name)).toEqual(['Student Z', 'Student Z'])
  })

  it('deletes the name with the last graph, and undo brings back both', async () => {
    const [first] = await make(['Student A'])
    const [second] = await make(['Student A'], { measure: 'Letter names' })
    await deleteItem(first!)
    expect(await db.students.count()).toBe(1)
    const undo = await deleteItem(second!)
    expect(await db.students.count()).toBe(0)
    await undo()
    expect((await listGraphs()).map((g) => g.name)).toEqual(['Student A'])
  })

  it('reads a pasted list and spots a repeat', () => {
    const names = readNames('Student A\r\n\n  Student   B \nstudent a')
    expect(names).toEqual(['Student A', 'Student B', 'student a'])
    expect(repeatedName(names)).toBe('student a')
    expect(repeatedName(names.slice(0, 2))).toBeUndefined()
  })

  it('counts graphs as student records, so the home page can leave them out', async () => {
    await make(['Student A'])
    expect(await recentItems(5, (item) => !isStudentRecord(item))).toEqual([])
    expect(isStudentRecord({ kind: 'story', studentId: 'x' })).toBe(true)
    expect(isStudentRecord({ kind: 'board', studentId: null })).toBe(false)
  })
})

describe('entering scores', () => {
  it('has a sheet for each group and skill', async () => {
    await make(['Student A', 'Student B'])
    await make(['Student A'], { measure: 'Letter names' })
    await make(['Student C'], { group: '' })
    expect(sheetsFrom(await listGraphs()).map((s) => [s.name, s.graphs.length])).toEqual([
      ['Not in a group: Letter sounds', 1],
      ['Purple group: Letter names', 1],
      ['Purple group: Letter sounds', 2],
    ])
  })

  it('keeps one score a day while typing, and its label', async () => {
    const [id] = await make(['Student A'])
    await saveScore(id!, 'progressPoints', { ...point(DAY_1, 3), label: 'Week 1' })
    await Promise.all([setScoreOn(id!, 'progressPoints', DAY_1, 4), setScoreOn(id!, 'progressPoints', DAY_1, 42)])
    await setScoreOn(id!, 'benchmarks', DAY_1, 40)
    const data = await dataOf(id!)
    expect(data.progressPoints).toMatchObject([{ score: 42, label: 'Week 1' }])
    expect(data.benchmarks).toHaveLength(1)
    await setScoreOn(id!, 'progressPoints', DAY_1, null)
    expect((await dataOf(id!)).progressPoints).toEqual([])
  })

  it('moves a whole day, or nothing if a score is in the way', async () => {
    const ids = await make(['Student A', 'Student B'])
    for (const id of ids) await setScoreOn(id, 'progressPoints', DAY_1, 10)
    await setScoreOn(ids[1]!, 'progressPoints', DAY_2, 20)
    await expect(moveScores(ids, 'progressPoints', DAY_1, DAY_2)).rejects.toThrow()
    expect(scoreOn(await dataOf(ids[0]!), 'progressPoints', DAY_1)?.score).toBe(10)

    await setScoreOn(ids[1]!, 'progressPoints', DAY_2, null)
    await moveScores(ids, 'progressPoints', DAY_1, DAY_2)
    for (const id of ids) expect((await dataOf(id)).progressPoints).toMatchObject([{ date: DAY_2, score: 10 }])
  })

  it('can change a benchmark into a progress check without doubling it', async () => {
    const [id] = await make(['Student A'])
    const score = point(DAY_1, 12)
    await saveScore(id!, 'benchmarks', score)
    await saveScore(id!, 'progressPoints', score)
    expect(await dataOf(id!)).toMatchObject({ benchmarks: [], progressPoints: [{ score: 12 }] })
  })

  it('refuses to save what a backup could not restore', async () => {
    const [id] = await make(['Student A'])
    await expect(saveScore(id!, 'benchmarks', point('2026-02-30', 1))).rejects.toThrow('real date')
    await expect(saveScore(id!, 'benchmarks', point(DAY_1, 1e9))).rejects.toThrow()
    expect((await dataOf(id!)).benchmarks).toEqual([])
    expect(() => isoDate('2026-99-99', '')).toThrow()
  })

  it.each([
    ['42', 42],
    [' 7.5 ', 7.5],
    ['7,5', 7.5],
    ['', null],
    ['-3', null],
    ['1e3', null],
    ['12345', null],
  ])('reads “%s” as %s', (typed, score) => expect(readScore(typed)).toBe(score))

  it('uses the local day, not the UTC one', () => {
    expect(today(new Date(2026, 9, 5, 8, 0))).toBe(DAY_1)
    expect(today(new Date(2026, 9, 5, 23, 59))).toBe(DAY_1)
  })
})

describe('the title', () => {
  it('follows the skill until it is changed', async () => {
    const [id] = await make(['Student A'])
    await renameMeasure(id!, 'Letter names')
    expect((await getItem(id!))!.title).toBe('Letter names')
    await db.items.update(id!, { title: 'My title' })
    await renameMeasure(id!, measure)
    expect((await getItem(id!))!.title).toBe('My title')
  })
})

describe('drawing', () => {
  const blank: GraphData = {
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
  const withScores = (...scores: number[]) => ({ ...blank, progressPoints: scores.map((s) => point(DAY_1, s)) })

  it('chooses round numbers that hold every score', () => {
    expect(scoreScale(withScores(12, 31))).toMatchObject({ low: 0, high: 40, ticks: [0, 10, 20, 30, 40] })
    expect(scoreScale(withScores(1, 2)).ticks).toEqual([0, 0.5, 1, 1.5, 2, 2.5])
    expect(scoreScale(withScores(0))).toMatchObject({ low: 0 })
    expect(scoreScale(blank).high).toBeGreaterThanOrEqual(100)
  })

  it('keeps the limits a teacher sets, unless a score falls outside', () => {
    expect(scoreScale({ ...withScores(30), yAxisMin: 10, yAxisMax: 75 })).toMatchObject({ low: 10, high: 75 })
    const stretched = scoreScale({ ...withScores(5, 90), yAxisMin: 10, yAxisMax: 75 })
    expect(stretched.low).toBeLessThanOrEqual(5)
    expect(stretched.high).toBeGreaterThanOrEqual(90)
    // A restored file could hold limits the wrong way round.
    const { low, high, ticks } = scoreScale({ ...blank, yAxisMin: 50, yAxisMax: 20 })
    expect(high).toBeGreaterThan(low)
    expect(ticks.length).toBeGreaterThan(1)
  })

  it('skips crowded dates and shows the year when it changes', () => {
    const at: Record<string, number> = { '2026-12-01': 0, '2026-12-02': 5, '2027-02-01': 100 }
    expect(dateTicks(Object.keys(at), (date) => at[date]!, 50)).toEqual([
      { date: '2026-12-01', labelled: true, year: '2026' },
      { date: '2026-12-02', labelled: false, year: null },
      { date: '2027-02-01', labelled: true, year: '2027' },
    ])
  })

  it('stacks labels that would overlap and keeps them on the page', () => {
    const labels = [
      { id: 'a', words: 'Small group started', at: 50 },
      { id: 'b', words: 'New program', at: 60 },
      { id: 'c', words: 'x'.repeat(80), at: 290 },
    ]
    const { placed, rows } = stackLabels(labels, 13, 40, 300)
    expect(rows).toBe(3)
    for (const label of placed) expect(label.x).toBeGreaterThanOrEqual(40)
    expect(placed[2]!.words).toMatch(/…$/)
  })

  it('says how the latest score compares with the aimline', () => {
    const goalLine = { startDate: '2026-10-01', startScore: 10, endDate: '2026-10-21', endScore: 30, label: '' }
    const at = (date: string, score: number) => describeLatest({ ...blank, goalLine, progressPoints: [point(date, score)] })
    expect(at('2026-10-11', 23)).toMatch(/23 on 11 Oct 2026, 3 above the aimline/)
    expect(at('2026-10-11', 18.5)).toMatch(/1.5 below/)
    expect(at('2026-10-11', 20)).toMatch(/on the aimline/)
    expect(at('2026-11-30', 20)).not.toMatch(/aimline/)
    expect(describeLatest(blank)).toBeNull()
  })

  it('accepts the shape it makes', () => expect(graphModel.check(blank, '')).toEqual(blank))
})

describe('the PDF', () => {
  it('points at each of its parts', async () => {
    const pdf = await wrapJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 2, 1).text()
    // Latin-1 keeps one character for each byte.
    const bytes = Buffer.from(await wrapJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 2, 1).arrayBuffer()).toString('latin1')
    const offsets = [...pdf.matchAll(/^(\d{10}) 00000 n/gm)].map((match) => Number(match[1]))
    expect(offsets).toHaveLength(5)
    offsets.forEach((offset, i) => expect(bytes.slice(offset)).toMatch(new RegExp(`^${i + 1} 0 obj`)))
    expect(bytes.slice(Number(/startxref\n(\d+)/.exec(bytes)![1]))).toMatch(/^xref/)
  })

  it('has a file name every computer accepts', () => {
    const data = { measure: 'Sounds: a/b' } as GraphData
    expect(fileName({ name: 'Student "A"', data })).toBe('Student A , Sounds a b.pdf')
  })
})

it('editing needs the graph to still exist', () => expect(editGraph(crypto.randomUUID(), (d) => d)).rejects.toThrow())
