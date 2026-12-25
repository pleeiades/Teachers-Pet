import { MAX_SIDE, isBlank, newBoard, resizeBoard, type Square } from '../boards/grid.ts'
import type { BoardData } from '../boards/model.ts'
import type { TopicWord } from './model.ts'
import { sameWord } from './words.ts'

const toSquare = ({ word, image, arasaacId }: TopicWord): Square => ({ word, image, arasaacId, sound: null })

/** The smallest near-square board that holds every word. */
export function boardFrom(words: TopicWord[]): BoardData {
  const cols = Math.max(1, Math.ceil(Math.sqrt(words.length)))
  const board = newBoard(Math.max(1, Math.ceil(words.length / cols)), cols)
  words.forEach((entry, i) => (board.cells[i] = toSquare(entry)))
  return board
}

export function missingFrom(board: BoardData, words: TopicWord[]): TopicWord[] {
  const there = new Set(board.cells.map((square) => sameWord(square.word)))
  return words.filter((entry) => entry.word.trim() && !there.has(sameWord(entry.word)))
}

/**
 * Adds the topic's new words to a board made earlier. Nothing already on it moves,
 * because students learn where words are. Returns null if they can't all fit.
 */
export function addMissing(board: BoardData, words: TopicWord[]): BoardData | null {
  const waiting = missingFrom(board, words)
  let grown = board
  while (grown.cells.filter(isBlank).length < waiting.length) {
    const { rows, cols } = grown
    if (rows === MAX_SIDE && cols === MAX_SIDE) return null
    const wider = rows === MAX_SIDE || (cols <= rows && cols < MAX_SIDE)
    grown = resizeBoard(grown, wider ? rows : rows + 1, wider ? cols + 1 : cols)!
  }
  return { ...grown, cells: grown.cells.map((square) => (isBlank(square) && waiting.length ? toSquare(waiting.shift()!) : square)) }
}
