import { describe, expect, it } from 'vitest'
import { applyEdit, remember, reverse, turnMark, type Edit } from '../src/tools/worksheets/edits.ts'
import { fileName } from '../src/tools/worksheets/exportPdf.ts'
import { GLYPHS } from '../src/tools/worksheets/glyphs.ts'
import { fileKind, titleFrom } from '../src/tools/worksheets/importFiles.ts'
import { SYMBOLS, type Mark } from '../src/tools/worksheets/model.ts'
import { placeOnA4 } from '../src/tools/worksheets/paper.ts'
import { writePdf } from '../src/tools/worksheets/writePdf.ts'

const mark = (id: string, change: Partial<Mark> = {}): Mark => ({
  id,
  page: 0,
  symbol: '7',
  x: 0.5,
  y: 0.5,
  size: 0.05,
  ...change,
})
const bytes = (text: string) => new Uint8Array(Buffer.from(text, 'latin1')).buffer

describe('editing', () => {
  it('undoes placing, moving and removing', () => {
    const [a, b] = [mark('a'), mark('b')]
    const edits: Edit[] = [
      { before: [], after: [b] },
      { before: [a], after: [mark('a', { x: 0.1 })] },
      { before: [b], after: [] },
    ]
    const end = edits.reduce(applyEdit, [a])
    expect(end).toEqual([mark('a', { x: 0.1 })])
    expect(edits.toReversed().map(reverse).reduce(applyEdit, end)).toEqual([a])
  })

  it('undoes a run of arrow presses in one go', () => {
    const at = (x: number) => mark('a', { x })
    const nudge = (from: number, to: number): Edit => ({ before: [at(from)], after: [at(to)], key: 'nudge a' })
    const done = [nudge(0.1, 0.2), nudge(0.2, 0.3)].reduce(remember, [])
    expect(done).toEqual([nudge(0.1, 0.3)])
  })

  it('returns symbols to where they were after four turns', () => {
    const page = { image: '', width: 100, height: 200 }
    const turned = { ...page, width: 200, height: 100 }
    const start = mark('a', { x: 0.25, y: 0.1 })
    const once = turnMark(start, page)
    expect(once).toMatchObject({ x: 0.9, y: 0.25, size: 0.025 })
    const end = turnMark(turnMark(turnMark(once, turned), page), turned)
    expect(end.x).toBeCloseTo(start.x)
    expect(end.y).toBeCloseTo(start.y)
    expect(end.size).toBeCloseTo(start.size)
  })
})

describe('opening files', () => {
  it('goes by the contents', () => {
    expect(fileKind(bytes('%PDF-1.7'))).toBe('pdf')
    expect(fileKind(bytes('\xff\xd8\xff\xe0'))).toBe('picture')
    expect(fileKind(bytes('PK\x03\x04'))).toBe('office')
    expect(fileKind(bytes('hello'))).toBe('unknown')
    expect(fileKind(bytes(''))).toBe('unknown')
  })

  it('makes a title from a useful file name only', () => {
    const now = new Date(2026, 11, 25)
    expect(titleFrom('Adding_to_20.pdf', now)).toBe('Adding to 20')
    expect(titleFrom('IMG_4821.jpeg', now)).toBe('Worksheet, 25 December 2026')
    expect(titleFrom('image.jpg', now)).toBe('Worksheet, 25 December 2026')
  })
})

describe('printing', () => {
  it('keeps A4 pages at their true size and fits others inside the margins', () => {
    expect(placeOnA4({ width: 1556, height: 2200 })).toMatchObject({ x: 0, y: 0, width: 210, height: 297 })
    const photo = placeOnA4({ width: 2200, height: 1650 })
    expect(photo.paper).toEqual({ width: 297, height: 210 })
    expect(photo.y).toBeCloseTo(6)
    expect(photo.width / photo.height).toBeCloseTo(4 / 3)
  })

  it('writes a PDF whose index points at every object', async () => {
    const page = { image: '', width: 1556, height: 2200 }
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff])
    const pdf = writePdf([{ page, marks: [mark('a')], jpeg }, { page, marks: [], jpeg }])
    const text = Buffer.from(await pdf.arrayBuffer()).toString('latin1')
    const table = Number(/startxref\n(\d+)/.exec(text)![1])
    expect(text.slice(table, table + 4)).toBe('xref')
    const offsets = [...text.slice(table).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]))
    expect(offsets).toHaveLength(8)
    offsets.forEach((offset, i) => expect(text.slice(offset)).toMatch(new RegExp(`^${i + 1} 0 obj`)))
  })

  it('has an outline for every symbol, in the form the PDF writer reads', () => {
    for (const symbol of SYMBOLS) expect(GLYPHS[symbol]).toMatch(/^(M[-\d ]+([LC][-\d ]+)+Z)+$/)
  })

  it('makes a file name every system accepts', () => {
    expect(fileName('Week 3: 1/2 + 1/4?')).toBe('Week 3 1 2 + 1 4')
    expect(fileName('???')).toBe('Worksheet')
  })
})
