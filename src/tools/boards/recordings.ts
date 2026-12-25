import { useEffect } from 'react'
import { saveRecording } from '../../library/download.ts'
import { findRecording } from '../../speech/recordings.ts'
import { changeItem } from '../../storage/items.ts'
import type { Item } from '../../storage/types.ts'
import type { Square } from './grid.ts'

const needsRecording = (square: Square) => !square.sound && square.word.trim() !== ''

const sameSquare = (a: Square, b: Square) => a.word === b.word && a.arasaacId === b.arasaacId

/** Gives squares their recorded word, where there is one. The rest keep the device's voice. */
export async function addRecordings(id: string, squares: Square[]): Promise<void> {
  const ready: { square: Square; sound: string }[] = []
  await Promise.all(
    squares.filter(needsRecording).map(async (square) => {
      try {
        const name = await findRecording(square.word, square.arasaacId)
        if (name) ready.push({ square, sound: await saveRecording(name) })
      } catch (error) {
        // Offline, most likely. It's tried again when the board is next changed or opened.
        console.warn(error)
      }
    }),
  )
  if (ready.length === 0) return
  await changeItem(id, 'board', (board) => ({
    ...board,
    cells: board.cells.map((square) => {
      const found = needsRecording(square) && ready.find((entry) => sameSquare(entry.square, square))
      return found ? { ...square, sound: found.sound } : square
    }),
  }))
}

/** Keeps a board's recordings up to date as the teacher works. Waits for a pause in typing. */
export function useBoardRecordings({ id, data }: Item<'board'>): void {
  useEffect(() => {
    if (!data.cells.some(needsRecording)) return
    const timer = setTimeout(() => void addRecordings(id, data.cells).catch(console.warn), 400)
    return () => clearTimeout(timer)
  }, [id, data])
}
