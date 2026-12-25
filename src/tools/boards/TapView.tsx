import { useEffect, useMemo, useRef, useState } from 'react'
import { useRecordings } from '../../speech/useRecordings.ts'
import { speak, stopSpeaking } from '../../speech/voice.ts'
import type { Item } from '../../storage/types.ts'
import { isBlank } from './grid.ts'
import { useBoardRecordings } from './recordings.ts'
import { SquareFace } from './SquareFace.tsx'

/**
 * What a student uses. It must never save, count or send what they tap. The
 * highlighted square is only on screen, and is forgotten as soon as the word ends.
 */
export function TapView({ item }: { item: Item<'board'> }) {
  const { rows, cols, cells } = item.data
  const [lit, setLit] = useState<number | null>(null)
  const turn = useRef(0)
  const recordings = useRecordings(useMemo(() => cells.map((square) => square.sound), [cells]))

  useEffect(() => stopSpeaking, [])
  // For a board opened before the editor had finished. It runs on opening, never on a tap.
  useBoardRecordings(item)

  const tap = (at: number) => {
    const mine = ++turn.current
    setLit(at)
    const { word, sound } = cells[at]!
    const done = () => {
      // Stays lit long enough to see, even when there's no voice.
      setTimeout(() => turn.current === mine && setLit(null), 500)
    }
    speak(word, done, sound ? recordings.get(sound) : undefined)
  }

  return (
    <div className="flex h-full flex-col">
      <ul
        aria-label={item.title}
        className="grid min-h-0 flex-1 gap-1.5 md:gap-2.5"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {cells.map((square, i) => (
          <li key={i} className="min-h-0">
            {!isBlank(square) && (
              <button
                aria-label={square.word.trim() || 'Picture with no word'}
                className={`h-full w-full rounded-xl border-2 p-[4%] ${
                  lit === i ? 'border-kingfisher bg-kingfisher/15 ring-4 ring-kingfisher' : 'border-ink bg-paper'
                }`}
                onClick={() => tap(i)}
              >
                <SquareFace square={square} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {/* The space on the right is for the leave button. */}
      <p className="flex min-h-14 items-center pr-42 text-sm leading-tight text-quiet">This board doesn’t remember what you tap.</p>
    </div>
  )
}
