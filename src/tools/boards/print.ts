import { CREDIT, FONT, LINE_HEIGHT, drawPicture, fitText, loadPicture, pagesToPdf, wrap, type Pen } from '../../print/draw.ts'
import { A4 } from '../../print/pdf.ts'
import type { Square } from './grid.ts'
import type { BoardData } from './model.ts'

/** Everything here is in millimetres. */
const MM_PER_POINT = 25.4 / 72
const MARGIN = 10
const HEADER = 13
const FOOTER = 7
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

export function boardPdf(title: string, board: BoardData): Promise<File> {
  const { paper, squares } = layOut(board.rows, board.cols)
  return pagesToPdf(title, paper, [(pen) => drawBoard(pen, title, board, paper, squares)])
}

async function drawBoard(
  pen: Pen,
  title: string,
  board: BoardData,
  paper: { width: number; height: number },
  squares: Box[],
): Promise<void> {
  const middle = paper.width / 2
  pen.font = `bold 7px ${FONT}`
  pen.fillText(title, middle, MARGIN + 4, paper.width - MARGIN * 2)

  const pad = Math.min(3, squares[0]!.width * 0.06)
  const labels = board.cells.map((square) => {
    const box = squares[0]!
    // A word gets no more than a third of its square.
    const room = { width: box.width - pad * 2, height: box.height * 0.32 }
    return square.word.trim() ? fitText(pen, square.word, room, LARGEST, SMALLEST) : null
  })
  const shared = Math.max(COMFORTABLE, Math.min(...labels.map((label) => label?.size ?? LARGEST)))
  for (const [i, square] of board.cells.entries()) {
    const size = Math.min(shared, labels[i]?.size ?? shared)
    await drawSquare(pen, square, squares[i]!, pad, size)
  }

  if (board.cells.some((square) => square.arasaacId !== null)) {
    pen.font = `2.6px ${FONT}`
    pen.fillText(
      CREDIT,
      middle,
      paper.height - MARGIN - 1.5,
      paper.width - MARGIN * 2,
    )
  }
}

async function drawSquare(pen: Pen, square: Square, box: Box, pad: number, size: number) {
  pen.lineWidth = 0.4
  pen.strokeRect(box.x, box.y, box.width, box.height)
  const width = box.width - pad * 2
  pen.font = `bold ${size}px ${FONT}`
  const lines = square.word.trim()
    ? (wrap(square.word, width, 3, (line) => pen.measureText(line).width) ?? [square.word.trim()])
    : []
  const textHeight = lines.length * size * LINE_HEIGHT

  const picture = square.image && (await loadPicture(square.image))
  // With no picture, the word sits in the middle of the square.
  const textTop = picture ? box.y + box.height - pad - textHeight : box.y + (box.height - textHeight) / 2
  lines.forEach((line, i) => {
    // The last argument squeezes a line that still doesn't fit, so it never crosses the border.
    pen.fillText(line, box.x + box.width / 2, textTop + (i + 0.5) * size * LINE_HEIGHT, width)
  })
  if (!picture) return

  const room = { width, height: box.height - pad * 2 - (textHeight ? textHeight + pad / 2 : 0) }
  drawPicture(pen, picture, { x: box.x + pad, y: box.y + pad, ...room })
  picture.close()
}
