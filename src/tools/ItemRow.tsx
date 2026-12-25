import { useState, type SubmitEvent } from 'react'
import { describeDay } from '../app/dates.ts'
import { itemHref } from '../app/router.ts'
import { attempt, showToast } from '../app/toast.ts'
import { MAX_TITLE, deleteItem, duplicateItem, renameItem } from '../storage/items.ts'
import type { Item } from '../storage/types.ts'
import type { Tool } from './registry.ts'

export function ItemRow({ item, tool }: { item: Item; tool: Tool }) {
  const [renaming, setRenaming] = useState(false)

  const remove = async () => {
    const undo = await attempt(() => deleteItem(item.id), `“${item.title}” couldn’t be deleted.`)
    if (undo) {
      showToast(`Deleted “${item.title}”`, {
        label: 'Undo',
        run: () => void attempt(undo, `“${item.title}” couldn’t be put back.`),
      })
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line py-4">
      <div aria-hidden="true" className="h-16 w-20 shrink-0 overflow-hidden rounded-sm border border-line bg-paper">
        <tool.Preview item={item} />
      </div>
      <div className="min-w-0 flex-1 basis-48">
        {renaming ? (
          <RenameForm item={item} onDone={() => setRenaming(false)} />
        ) : (
          <>
            <a href={itemHref(tool, item.id)} className="block py-1 text-lg font-semibold wrap-anywhere underline-offset-4 hover:underline">
              {item.title}
            </a>
            <p className="text-sm text-quiet">Changed {describeDay(item.updatedAt)}</p>
          </>
        )}
      </div>
      {!renaming && (
        <div className="flex w-full gap-2 sm:w-auto" role="group" aria-label={`Actions for ${item.title}`}>
          <button className="button button-small flex-1" onClick={() => setRenaming(true)}>
            Rename
          </button>
          <button
            className="button button-small flex-1"
            onClick={() => void attempt(() => duplicateItem(item.id), `“${item.title}” couldn’t be copied.`)}
          >
            Copy
          </button>
          <button className="button button-small flex-1" onClick={remove}>
            Delete
          </button>
        </div>
      )}
    </li>
  )
}

function RenameForm({ item, onDone }: { item: Item; onDone: () => void }) {
  const [title, setTitle] = useState(item.title)

  const submit = async (event: SubmitEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    await attempt(() => renameItem(item.id, title), 'The new name couldn’t be saved.')
    onDone()
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={(event) => event.key === 'Escape' && onDone()}
      className="flex flex-wrap gap-2"
    >
      <input
        autoFocus
        aria-label={`New name for ${item.title}`}
        className="field flex-1 basis-56"
        maxLength={MAX_TITLE}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        spellCheck={false}
      />
      <button className="button button-main" disabled={!title.trim()}>
        Save name
      </button>
      <button type="button" className="button" onClick={onDone}>
        Cancel
      </button>
    </form>
  )
}
