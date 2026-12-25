import { describe, expect, it } from 'vitest'
import { isStudentRecord } from '../src/storage/sensitivity.ts'
import { applyEdit, remember, reverse, turnMark, type Edit } from '../src/tools/worksheets/edits.ts'
import { fileKind, titleFrom } from '../src/tools/worksheets/importFiles.ts'
import { FIRST_LOOK } from '../src/tools/worksheets/look.ts'
import { worksheetModel, type Mark } from '../src/tools/worksheets/model.ts'
import { placeOnA4 } from '../src/tools/worksheets/paper.ts'
import { addPictures } from '../src/tools/worksheets/pictures.ts'
import { readWords } from '../src/tools/worksheets/words.ts'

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
})

describe('what is saved', () => {
  const id = '00000000-0000-4000-8000-000000000001'
  const page = { image: 'a'.repeat(64), width: 210, height: 297 }
  const older = { pages: [page], symbolSize: 0.05, marks: [mark(id)] }

  it('accepts worksheets made before there was a choice of look', () => {
    expect(worksheetModel.check(older, 'data')).toEqual(older)
  })

  it('accepts a look, and refuses one with nothing to place', () => {
    const chosen = { ...older, marks: [mark(id, { symbol: 'evaporate' })], look: { ...FIRST_LOOK, words: ['evaporate'] } }
    expect(worksheetModel.check(chosen, 'data')).toEqual(chosen)
    expect(() => worksheetModel.check({ ...older, look: { ...FIRST_LOOK, keypads: [] } }, 'data')).toThrow('is empty')
    expect(() => worksheetModel.check({ ...older, look: { ...FIRST_LOOK, colour: 'pink' } }, 'data')).toThrow()
  })

  it('keeps every picture in use, on the keypad or only on the page', () => {
    const picture = (letter: string) => ({ image: letter.repeat(64), arasaacId: 2239 })
    const data = {
      ...older,
      look: { ...FIRST_LOOK, keypads: ['pictures' as const], pictures: [{ name: 'bee', picture: picture('b') }] },
      marks: [mark(id, { symbol: 'coat', picture: picture('c') })],
    }
    expect(worksheetModel.check(data, 'data')).toEqual(data)
    expect(worksheetModel.assetIds(data)).toEqual(['a', 'b', 'c'].map((letter) => letter.repeat(64)))
  })

  it('adds pictures once each, naming the teacher’s own', () => {
    const own = (letter: string) => ({ name: '', picture: { image: letter.repeat(64), arasaacId: null } })
    const list = addPictures(addPictures([], [own('a')]), [own('a'), own('b')])
    expect(list.map((each) => each.name)).toEqual(['My picture 1', 'My picture 2'])
    const many = Array.from({ length: 50 }, (_, i) => ({ name: 'x', picture: { image: String(i), arasaacId: null } }))
    expect(addPictures(list, many)).toHaveLength(40)
  })

  it('counts as a student record once it has answers', () => {
    const item = { kind: 'worksheet' as const, studentId: null }
    expect(isStudentRecord({ ...item, data: older })).toBe(true)
    expect(isStudentRecord({ ...item, data: { ...older, marks: [] } })).toBe(false)
    expect(isStudentRecord(item)).toBe(true)
  })

  it('reads typed words, keeping capitals and saying which don’t fit', () => {
    expect(readWords('1. solid, liquid\ngas\ngas, Gas')).toEqual({ words: ['solid', 'liquid', 'gas', 'Gas'], left: [] })
    expect(readWords(`ok, ${'x'.repeat(41)}`)).toEqual({ words: ['ok'], left: ['x'.repeat(41)] })
  })
})
