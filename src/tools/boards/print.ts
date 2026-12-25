import { A4, makePdf, pdfName } from '../../print/pdf.ts'
import { db } from '../../storage/db.ts'
import type { Square } from './grid.ts'
import type { BoardData } from './model.ts'

/** Everything here is in millimetres until it is drawn. */
const DOTS_PER_MM = 300 / 25.4
const MM_PER_POINT = 25.4 / 72
const MARGIN = 10
const HEADER = 13
const FOOTER = 7
const FONT = 'Arial, Helvetica, sans-serif'
const LINE_HEIGHT = 1.15
const LARGEST = 30 * MM_PER_POINT
const SMALLEST = 4 * MM_PER_POINT
/** Words are the same size across a board, unless a long one would push the rest below this. */
const COMFORTABLE = 14 * MM_PER_POINT

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** One A4 page, turned whichever way suits the board. Every square is the same size. */
export function layOut(rows: number, cols: number): { paper: { width: number; height: number }; squares: Box[] } {
  const paper = cols > rows ? { width: A4.long, height: A4.short } : { width: A4.short, height: A4.long }
  const width = (paper.width - MARGIN * 2) / cols
  const height = (paper.height - MARGIN * 2 - HEADER - FOOTER) / rows
  const squares = Array.from({ length: rows * cols }, (_, i) => ({
    x: MARGIN + (i % cols) * width,
    y: MARGIN + HEADER + Math.floor(i / cols) * height,
    width,
    height,
  }))
  return { paper, squares }
}

/** Splits words over lines, or returns null if they don't fit in that many. `measure` gives a line's width. */
export function wrap(words: string, width: number, lines: number, measure: (line: string) => number): string[] | null {
  const result: string[] = []
  for (const word of words.trim().split(/\s+/)) {
    if (measure(word) > width) return null
    const last = result.at(-1)
    if (last !== undefined && measure(`${last} ${word}`) <= width) result[result.length - 1] = `${last} ${word}`
    else result.push(word)
  }
  return result.length <= lines ? result : null
}

export async function boardPdf(title: string, board: BoardData): Promise<File> {
  const { paper, squares } = layOut(board.rows, board.cols)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(paper.width * DOTS_PER_MM)
  canvas.height = Math.round(paper.height * DOTS_PER_MM)
  const pen = canvas.getContext('2d', { alpha: false })
  if (!pen) throw new Error('This browser could not draw the page.')
  pen.fillStyle = 'white'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.scale(DOTS_PER_MM, DOTS_PER_MM)
  pen.imageSmoothingQuality = 'high'
  pen.fillStyle = 'black'
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'

  const middle = paper.width / 2
  pen.font = `bold 7px ${FONT}`
  pen.fillText(title, middle, MARGIN + 4, paper.width - MARGIN * 2)

  const pad = Math.min(3, squares[0]!.width * 0.06)
  const labels = board.cells.map((square) => fitWord(pen, square.word, squares[0]!, pad))
  const shared = Math.max(COMFORTABLE, Math.min(...labels.map((label) => label?.size ?? LARGEST)))
  for (const [i, square] of board.cells.entries()) {
    const size = Math.min(shared, labels[i]?.size ?? shared)
    await drawSquare(pen, square, squares[i]!, pad, size)
  }

  if (board.cells.some((square) => square.arasaacId !== null)) {
    pen.font = `2.6px ${FONT}`
    pen.fillText(
      'Pictograms: Sergio Palao for ARASAAC (arasaac.org), property of the Government of Aragón. Licence: CC BY-NC-SA 4.0',
      middle,
      paper.height - MARGIN - 1.5,
      paper.width - MARGIN * 2,
    )
  }

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.92))
  if (!blob) throw new Error('This browser could not make the page.')
  const jpeg = new Uint8Array(await blob.arrayBuffer())
  const pdf = makePdf([{ jpeg, pixels: { width: canvas.width, height: canvas.height }, paper }])
  // Hands the memory back at once, which matters on older iPads.
  canvas.width = canvas.height = 0
  return new File([pdf], pdfName(title), { type: pdf.type })
}

/** The largest type that fits a word in its share of the square. */
function fitWord(pen: CanvasRenderingContext2D, word: string, box: Box, pad: number) {
  if (!word.trim()) return null
  const width = box.width - pad * 2
  for (let size = LARGEST; size >= SMALLEST; size *= 0.94) {
    const lines = Math.min(3, Math.floor((box.height * 0.32) / (size * LINE_HEIGHT)))
    if (lines < 1) continue
    pen.font = `bold ${size}px ${FONT}`
    const fitted = wrap(word, width, lines, (line) => pen.measureText(line).width)
    if (fitted) return { size, lines: fitted }
  }
  return { size: SMALLEST, lines: [word.trim()] }
}

async function drawSquare(pen: CanvasRenderingContext2D, square: Square, box: Box, pad: number, size: number) {
  pen.lineWidth = 0.4
  pen.strokeRect(box.x, box.y, box.width, box.height)
  const width = box.width - pad * 2
  pen.font = `bold ${size}px ${FONT}`
  const lines = square.word.trim()
    ? (wrap(square.word, width, 3, (line) => pen.measureText(line).width) ?? [square.word.trim()])
    : []
  const textHeight = lines.length * size * LINE_HEIGHT

  const picture = square.image && (await db.assets.get(square.image))
  // With no picture, the word sits in the middle of the square.
  const textTop = picture ? box.y + box.height - pad - textHeight : box.y + (box.height - textHeight) / 2
  lines.forEach((line, i) => {
    // The last argument squeezes a line that still doesn't fit, so it never crosses the border.
    pen.fillText(line, box.x + box.width / 2, textTop + (i + 0.5) * size * LINE_HEIGHT, width)
  })
  if (!picture) return

  const bitmap = await createImageBitmap(new Blob([picture.bytes], { type: picture.type }))
  const room = { width, height: box.height - pad * 2 - (textHeight ? textHeight + pad / 2 : 0) }
  const scale = Math.min(room.width / bitmap.width, room.height / bitmap.height)
  const drawn = { width: bitmap.width * scale, height: bitmap.height * scale }
  pen.drawImage(
    bitmap,
    box.x + (box.width - drawn.width) / 2,
    box.y + pad + (room.height - drawn.height) / 2,
    drawn.width,
    drawn.height,
  )
  bitmap.close()
}
