import { createItem } from '../../storage/items.ts'
import type { BoardData } from './model.ts'

export type Square = BoardData['cells'][number]

export const MAX_SIDE = 8

const blank = (): Square => ({ word: '', image: null, sound: null, arasaacId: null })

export const isBlank = (square: Square) => !square.word.trim() && !square.image

export function newBoard(rows: number, cols: number): BoardData {
  return { rows, cols, cells: Array.from({ length: rows * cols }, blank) }
}

export async function createBoard(): Promise<string> {
  const { id } = await createItem({ kind: 'board', title: 'New board', data: newBoard(3, 3) })
  return id
}

/**
 * Changes the size without losing a word. Squares keep their row and column where
 * they can, because students learn where words are. If that would cut any off, the
 * filled squares close up in order. Returns null if they can't all fit.
 */
export function resizeBoard(board: BoardData, rows: number, cols: number): BoardData | null {
  const next = newBoard(rows, cols)
  const filled = board.cells.filter((square) => !isBlank(square))
  const staysPut = board.cells.every(
    (square, i) => isBlank(square) || (Math.floor(i / board.cols) < rows && i % board.cols < cols),
  )
  if (staysPut) {
    board.cells.forEach((square, i) => {
      if (!isBlank(square)) next.cells[Math.floor(i / board.cols) * cols + (i % board.cols)] = square
    })
    return next
  }
  if (filled.length > next.cells.length) return null
  filled.forEach((square, i) => (next.cells[i] = square))
  return next
}

export function changeSquare(board: BoardData, at: number, change: Partial<Square>): BoardData {
  return { ...board, cells: board.cells.map((square, i) => (i === at ? { ...square, ...change } : square)) }
}

export function swapSquares(board: BoardData, a: number, b: number): BoardData {
  const cells = [...board.cells]
  const [first, second] = [cells[a], cells[b]]
  if (!first || !second) return board
  cells[a] = second
  cells[b] = first
  return { ...board, cells }
}
