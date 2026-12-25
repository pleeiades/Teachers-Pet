import { GLYPHS } from './glyphs.ts'
import type { Mark, WorksheetPage } from './model.ts'
import { placeOnA4 } from './paper.ts'

/** Pen blue, as red, green and blue from 0 to 1. Matches --pen in worksheets.css. */
const PEN = '0.102 0.227 0.612'
const POINTS_PER_MM = 72 / 25.4

export interface PdfPage {
  page: WorksheetPage
  marks: Mark[]
  /** The page's picture, as a colour JPEG of the page's width and height. */
  jpeg: Uint8Array<ArrayBuffer>
}

/**
 * Writes a PDF holding one picture and some outlines per page. That needs so
 * little of the format that a library isn't worth its risk. No title or author
 * is included, because a worksheet's name can contain a student's.
 */
export function writePdf(pages: PdfPage[]): Blob {
  const encoder = new TextEncoder()
  const parts: Uint8Array<ArrayBuffer>[] = []
  const offsets: number[] = []
  let length = 0
  const write = (part: string | Uint8Array<ArrayBuffer>) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part
    parts.push(bytes)
    length += bytes.length
  }
  const object = (id: number, dictionary: string, stream?: Uint8Array<ArrayBuffer>) => {
    offsets[id] = length
    write(`${id} 0 obj\n`)
    if (stream) {
      write(`<< ${dictionary} /Length ${stream.length} >>\nstream\n`)
      write(stream)
      write('\nendstream')
    } else {
      write(`<< ${dictionary} >>`)
    }
    write('\nendobj\n')
  }

  // Objects 1 and 2 are the catalogue and page list. Each page then takes three.
  const idFor = (index: number) => 3 + index * 3
  write('%PDF-1.4\n')
  object(1, '/Type /Catalog /Pages 2 0 R')
  object(2, `/Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${idFor(i)} 0 R`).join(' ')}]`)
  pages.forEach(({ page, marks, jpeg }, index) => {
    const id = idFor(index)
    const { paper } = placeOnA4(page)
    const box = `[0 0 ${round(paper.width * POINTS_PER_MM)} ${round(paper.height * POINTS_PER_MM)}]`
    object(id, `/Type /Page /Parent 2 0 R /MediaBox ${box} /Contents ${id + 1} 0 R /Resources << /XObject << /Page ${id + 2} 0 R >> >>`)
    object(id + 1, '', encoder.encode(drawPage(page, marks)))
    object(
      id + 2,
      `/Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
      jpeg,
    )
  })

  const table = length
  const entries = offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
  write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${entries.join('')}`)
  write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}

/** PDF measures up from the bottom left, so heights are flipped. */
function drawPage(page: WorksheetPage, marks: Mark[]): string {
  const { paper, ...at } = placeOnA4(page)
  const [x, y, width, height] = [at.x, paper.height - at.y - at.height, at.width, at.height].map(
    (value) => value * POINTS_PER_MM,
  ) as [number, number, number, number]
  const lines = [`q ${round(width)} 0 0 ${round(height)} ${round(x)} ${round(y)} cm /Page Do Q`, `${PEN} rg`]
  for (const mark of marks) {
    const scale = (mark.size * width) / 1000
    const centreX = x + mark.x * width
    const centreY = y + (1 - mark.y) * height
    lines.push(`q ${scale.toFixed(6)} 0 0 ${(-scale).toFixed(6)} ${round(centreX)} ${round(centreY)} cm`)
    lines.push(toOperators(GLYPHS[mark.symbol]), 'Q')
  }
  return lines.join('\n')
}

const OPERATORS: Record<string, string> = { M: 'm', L: 'l', C: 'c', Z: 'h' }

/** SVG puts the letter before its numbers and PDF puts it after. */
function toOperators(path: string): string {
  const steps = [...path.matchAll(/([MLCZ])([^MLCZ]*)/g)]
  return steps.map(([, letter, numbers]) => `${numbers} ${OPERATORS[letter!]}`).join('\n') + '\nf'
}

const round = (value: number) => Number(value.toFixed(3))
