import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { count } from '../../app/dates.ts'
import { itemHref } from '../../app/router.ts'
import { attempt, showToast } from '../../app/toast.ts'
import { changeItem, createItem, getItem } from '../../storage/items.ts'
import type { Item } from '../../storage/types.ts'
import { BoardPreview } from '../boards/BoardPreview.tsx'
import { toolFor } from '../registry.ts'
import { addMissing, boardFrom, missingFrom } from './board.ts'

export function MakeBoard({ item }: { item: Item<'topic'> }) {
  const words = item.data.words.filter((entry) => entry.word.trim())
  const [busy, setBusy] = useState(false)
  // A copied topic keeps the link but not the ID, so it starts with no board of its own.
  const boardId = item.data.board?.topic === item.id ? item.data.board.id : null
  const made = useLiveQuery(async () => {
    const found = boardId ? await getItem(boardId) : undefined
    return found?.kind === 'board' ? found : null
  }, [boardId])
  if (made === undefined) return null

  const open = (id: string) => location.assign(itemHref(toolFor('board'), id))
  const make = async () => {
    setBusy(true)
    const id = await attempt(async () => {
      const board = await createItem({ kind: 'board', title: item.title, data: boardFrom(words) })
      await changeItem(item.id, 'topic', (data) => ({ ...data, board: { id: board.id, topic: item.id } }))
      return board.id
    }, 'The board couldn’t be made.')
    setBusy(false)
    if (id) open(id)
  }

  if (!made) {
    return (
      <div className="max-w-prose">
        <p>
          Makes an ALD board with a square for each word. Students can tap it and hear the words, or you can print
          it.
        </p>
        <button className="button button-main mt-4" disabled={busy || words.length === 0} onClick={() => void make()}>
          Make a board with {count(words.length, 'word')}
        </button>
      </div>
    )
  }

  const missing = missingFrom(made.data, words)
  const addNew = async () => {
    let fits = true
    const saved = await attempt(async () => {
      await changeItem(made.id, 'board', (latest) => {
        const next = addMissing(latest, words)
        fits = next !== null
        return next ?? latest
      })
      return true
    }, 'The new words couldn’t be added to the board.')
    if (saved) showToast(fits ? 'Added to the board.' : 'The board is full. Clear some squares first.')
  }

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div aria-hidden="true" className="h-40 w-44 overflow-hidden border-2 border-ink bg-paper">
        <BoardPreview item={made} />
      </div>
      <div className="max-w-prose min-w-0 flex-1 basis-72">
        <p>
          <strong className="wrap-anywhere">“{made.title}”</strong> is with your ALD boards. Open it to tap and hear
          the words, print it or change it.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="button button-main" onClick={() => open(made.id)}>
            Open the board
          </button>
          {missing.length > 0 && (
            <button className="button" onClick={() => void addNew()}>
              Add {count(missing.length, 'new word')} to it
            </button>
          )}
        </div>
        <p className="mt-3 text-sm text-quiet">
          Other changes to this topic don’t change the board, so its squares stay where students expect them.
        </p>
      </div>
    </div>
  )
}
