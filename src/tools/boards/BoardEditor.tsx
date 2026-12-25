import { useState } from 'react'
import { count } from '../../app/dates.ts'
import { PageTitle } from '../../app/Page.tsx'
import { toolHref } from '../../app/router.ts'
import { attempt, showToast } from '../../app/toast.ts'
import { deliverFile } from '../../backup/deliver.ts'
import { useVoice } from '../../speech/voice.ts'
import { MAX_TITLE, changeItem, renameItem } from '../../storage/items.ts'
import type { Item } from '../../storage/types.ts'
import { OpenStudentView } from '../../student/OpenStudentView.tsx'
import { toolFor } from '../registry.ts'
import { MAX_SIDE, isBlank, resizeBoard, swapSquares } from './grid.ts'
import { boardPdf } from './print.ts'
import { useBoardRecordings } from './recordings.ts'
import { SquareDialog } from './SquareDialog.tsx'
import { SquareFace } from './SquareFace.tsx'

export function BoardEditor({ item }: { item: Item<'board'> }) {
  const tool = toolFor('board')
  const board = item.data
  const [open, setOpen] = useState<number | null>(null)
  const [moving, setMoving] = useState<number | null>(null)
  const empty = board.cells.every(isBlank)
  useBoardRecordings(item)

  const pressSquare = (at: number) => {
    if (moving === null) return setOpen(at)
    setMoving(null)
    if (at !== moving) {
      void attempt(
        () => changeItem(item.id, 'board', (latest) => swapSquares(latest, moving, at)),
        'That square couldn’t be moved.',
      )
    }
  }

  return (
    <>
      <PageTitle tab="ALD board | Teacher’s Pet" className="sr-only">
        ALD board
      </PageTitle>
      <a href={toolHref(tool)} className="link inline-flex min-h-11 items-center">
        All ALD boards
      </a>
      <div className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-4">
        <BoardName id={item.id} title={item.title} />
        <BoardSize item={item} />
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <OpenStudentView tool={tool} id={item.id} disabled={empty} />
        <PrintButton item={item} disabled={empty} />
      </div>
      <VoiceNote needed={board.cells.some((square) => square.word.trim() && !square.sound)} />

      <p role="status" className="mt-6 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2">
        {moving === null ? (
          'Press a square to add or change its word and picture. Everything saves as you go.'
        ) : (
          <>
            <strong>Now press the square to move it to. The two squares will swap.</strong>
            <button className="button button-small" onClick={() => setMoving(null)}>
              Don’t move it
            </button>
          </>
        )}
      </p>
      <div className="mt-2 overflow-x-auto p-1">
        <ol
          aria-label="Squares on this board"
          className="grid gap-px border-2 border-ink bg-ink"
          style={{
            gridTemplateColumns: `repeat(${board.cols}, minmax(0, 1fr))`,
            // Never too small to press. A wide board scrolls sideways on a phone.
            gridAutoRows: 'minmax(2.75rem, 1fr)',
            minWidth: `${board.cols * 2.75}rem`,
            // Close to how it will print, but never so flat or tall that squares are hard to use.
            aspectRatio: board.cols > board.rows ? '277 / 170' : '190 / 240',
            maxWidth: board.cols > board.rows ? undefined : '42rem',
          }}
        >
          {board.cells.map((square, i) => (
            <li key={i} className="min-h-0 bg-paper">
              <button
                className={`group h-full w-full p-[4%] hover:bg-room focus-visible:relative focus-visible:z-1 ${
                  i === moving ? 'bg-room outline-4 -outline-offset-4 outline-kingfisher' : ''
                }`}
                aria-label={`${place(i, board.cols)}, ${square.word.trim() || (square.image ? 'picture with no word' : 'empty')}`}
                onClick={() => pressSquare(i)}
              >
                {isBlank(square) ? (
                  <span aria-hidden="true" className="text-3xl text-quiet">
                    +
                  </span>
                ) : (
                  <SquareFace square={square} />
                )}
              </button>
            </li>
          ))}
        </ol>
      </div>

      {open !== null && board.cells[open] && (
        <SquareDialog
          item={item}
          at={open}
          onGo={setOpen}
          onMove={() => {
            setMoving(open)
            setOpen(null)
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  )
}

const place = (i: number, cols: number) => `Row ${Math.floor(i / cols) + 1}, column ${(i % cols) + 1}`

function BoardName({ id, title }: { id: string; title: string }) {
  const [draft, setDraft] = useState(title)
  return (
    <label className="block min-w-0 flex-1 basis-72">
      <span className="font-semibold">Board name</span>
      <input
        className="field mt-1 text-xl font-bold"
        value={draft}
        maxLength={MAX_TITLE}
        spellCheck={false}
        autoComplete="off"
        onFocus={(event) => title === 'New board' && event.target.select()}
        onChange={(event) => {
          setDraft(event.target.value)
          void attempt(() => renameItem(id, event.target.value), 'The new name couldn’t be saved.')
        }}
        onBlur={() => !draft.trim() && setDraft(title)}
      />
    </label>
  )
}

function BoardSize({ item }: { item: Item<'board'> }) {
  const { rows, cols } = item.data

  const resize = async (change: { rows: number } | { cols: number }) => {
    let problem = ''
    await attempt(
      () =>
        // Works from the saved copy, because the other side may have only just changed.
        changeItem(item.id, 'board', (latest) => {
          const next = { rows: latest.rows, cols: latest.cols, ...change }
          const resized = resizeBoard(latest, next.rows, next.cols)
          if (resized) return resized
          const used = latest.cells.filter((square) => !isBlank(square)).length
          problem = `That size has ${count(next.rows * next.cols, 'square')}, and this board uses ${used}. Clear some squares first.`
          return latest
        }),
      'The new size couldn’t be saved.',
    )
    if (problem) showToast(problem)
  }

  return (
    <fieldset className="flex gap-3">
      <legend className="sr-only">Board size</legend>
      <SideLength label="Rows" value={rows} onChange={(next) => void resize({ rows: next })} />
      <SideLength label="Columns" value={cols} onChange={(next) => void resize({ cols: next })} />
    </fieldset>
  )
}

function SideLength({ label, value, onChange }: { label: string; value: number; onChange: (next: number) => void }) {
  return (
    <label className="block w-24">
      <span className="font-semibold">{label}</span>
      <select className="field mt-1" value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {Array.from({ length: MAX_SIDE }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
    </label>
  )
}

function PrintButton({ item, disabled }: { item: Item<'board'>; disabled: boolean }) {
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    await attempt(async () => deliverFile(await boardPdf(item.title, item.data)), 'The PDF couldn’t be made. Try again.')
    setBusy(false)
  }
  return (
    <button className="button" disabled={disabled || busy} onClick={() => void save()}>
      {busy ? 'Making the PDF…' : 'Get a PDF to print'}
    </button>
  )
}

/** Only shown when a word has no recording, so the device's own voice is needed. */
function VoiceNote({ needed }: { needed: boolean }) {
  const voice = useVoice()
  if (voice !== null || !needed) return null
  return (
    <p className="mt-4 max-w-prose border-l-4 border-alert pl-4">
      <strong>This device has no English voice of its own,</strong> so some squares won’t speak here. Look for
      “text to speech” in the device’s settings to add one, or open the board on another device.
    </p>
  )
}
