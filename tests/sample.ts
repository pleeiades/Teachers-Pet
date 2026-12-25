import { crc32, deflateSync } from 'node:zlib'
import type { BackupContents } from '../src/backup/contents.ts'
import { sha256 } from '../src/storage/assets.ts'
import type { Item } from '../src/storage/types.ts'
import { assetIdsIn, type DataByKind, type Kind } from '../src/tools/models.ts'

/** Made-up work for tests. Never put real names or student information here. */
export async function sampleContents(createdAt = Date.UTC(2026, 11, 1)): Promise<BackupContents> {
  const colours = [[220, 70, 60], [60, 140, 200], [240, 180, 40], [70, 160, 90]] as const
  const assets = await Promise.all(
    colours.map(async (rgb) => {
      const bytes = png(rgb)
      return { id: await sha256(bytes), type: 'image/png' as const, bytes }
    }),
  )
  const image = (i: number) => assets[i % assets.length]!.id
  const student = { id: id(900), name: 'Sample Student', createdAt, updatedAt: createdAt }
  const words = ['sun', 'rain', 'wind', 'cloud', 'storm', 'hot', 'cold', 'snow', 'sky']
  const item = <K extends Kind>(n: number, kind: K, title: string, data: DataByKind[K]) =>
    ({
      id: id(n),
      kind,
      title,
      studentId: kind === 'graph' ? student.id : null,
      data,
      assetIds: assetIdsIn(kind, data),
      createdAt: createdAt - n * 86_400_000,
      updatedAt: createdAt - n * 86_400_000,
    }) as Item

  const board = (from: number): DataByKind['board'] => ({
    rows: 3,
    cols: 3,
    cells: words.map((word, i) => ({ word, image: image(i + from), sound: null, arasaacId: null })),
  })
  const items = [
    item(1, 'board', 'Weather words', board(0)),
    item(2, 'worksheet', 'Adding to 20', {
      pages: [{ image: image(1), width: 210, height: 297 }],
      symbolSize: 0.05,
      marks: [{ id: id(800), page: 0, symbol: '7', x: 0.4, y: 0.25, size: 0.05 }],
    }),
    item(3, 'graph', 'Oral reading, Term 4', {
      measure: 'Words read correctly',
      group: 'Purple group',
      xAxisLabel: 'Date',
      yAxisLabel: 'Score',
      yAxisMin: 0,
      yAxisMax: null,
      benchmarks: [],
      progressPoints: [12, 15, 14, 21, 26, 31].map((score, i) => ({
        id: id(700 + i),
        date: `2026-10-${String(5 + i * 4).padStart(2, '0')}`,
        score,
        label: '',
      })),
      goalLine: null,
      phaseLines: [],
    }),
    item(4, 'story', 'Going to the library', {
      pages: [{ id: id(600), sentence: 'On Tuesday we go to the library.', image: image(3), arasaacId: null }],
      layout: { perSheet: 'one', textSize: 'large', lettering: 'plain', titlePage: true },
    }),
    item(5, 'board', 'Morning routine', board(2)),
    item(6, 'topic', 'Water words', {
      words: ['rain', 'river', 'dam'].map((word, i) => ({
        id: id(500 + i),
        word,
        image: i < 2 ? image(i) : null,
        arasaacId: null,
        sentence: i === 0 ? 'The rain fills our tank.' : '',
      })),
      board: null,
      print: { lettering: 'plain', cardSize: 'large', cardStyle: 'together', worksheets: ['match', 'trace'] },
    }),
  ]
  return { createdAt, items, students: [student], assets }
}

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

/** A small one-colour PNG. */
function png(rgb: readonly number[]): ArrayBuffer {
  const size = 32
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length)
    body.copy(out, 4)
    out.writeUInt32BE(crc32(body), body.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(size, 0)
  head.writeUInt32BE(size, 4)
  head.set([8, 2, 0, 0, 0], 8)
  const row = Buffer.from([0, ...Array.from({ length: size }, () => rgb).flat()])
  const pixels = Buffer.concat(Array.from({ length: size }, () => row))
  const file = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ])
  return new Uint8Array(file).buffer
}
