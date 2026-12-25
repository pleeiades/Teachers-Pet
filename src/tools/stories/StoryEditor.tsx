import { useLayoutEffect, useRef, useState } from 'react'
import { PageTitle } from '../../app/Page.tsx'
import { attempt, showToast } from '../../app/toast.ts'
import { MAX_TITLE, changeItem, renameItem } from '../../storage/items.ts'
import type { Item } from '../../storage/types.ts'
import { MAX_PAGES, type StoryData, type StoryPage } from './model.ts'
import { PageCard, moveButtonId } from './PageCard.tsx'
import { addPhotos, editPage, finishedPages, insertPage, movePage, newPage, removePage } from './pages.ts'
import { PhotoButton } from './PhotoButton.tsx'
import { StoryPrint } from './StoryPrint.tsx'
import { StoryReader } from './StoryReader.tsx'
import { NEW_TITLE } from './create.ts'
import { useDraft } from '../../app/useDraft.ts'
import './stories.css'

export function StoryEditor({ item }: { item: Item<'story'> }) {
  const { pages } = item.data
  const [open, setOpen] = useState<'reader' | 'print' | null>(null)
  const [added, setAdded] = useState<string | null>(null)
  const moved = useRef<{ id: string; by: -1 | 1 } | null>(null)

  const change = (edit: (data: StoryData) => StoryData) => changeItem(item.id, 'story', edit)
  const tryChange = (edit: (data: StoryData) => StoryData) =>
    attempt(() => change(edit), 'Your last change wasn’t saved.')
  const title = useDraft(item.title, (value) => renameItem(item.id, value), 'The new title wasn’t saved.')

  // Moving a card makes the browser drop focus, so put it back on the button that was pressed.
  const order = pages.map((page) => page.id).join()
  useLayoutEffect(() => {
    if (!moved.current) return
    const { id, by } = moved.current
    moved.current = null
    const button = (way: -1 | 1) => document.getElementById(moveButtonId(id, way)) as HTMLButtonElement | null
    const target = button(by)?.disabled ? button(by === 1 ? -1 : 1) : button(by)
    target?.focus()
  }, [order])

  const move = (id: string, by: -1 | 1) => {
    moved.current = { id, by }
    void tryChange((data) => movePage(data, id, by))
  }

  const add = () => {
    const page = newPage()
    setAdded(page.id)
    void tryChange((data) => insertPage(data, page))
  }

  const remove = async (page: StoryPage, at: number) => {
    await tryChange((data) => removePage(data, page.id))
    showToast(`Deleted page ${at + 1}`, {
      label: 'Undo',
      run: () => void tryChange((data) => insertPage(data, page, at)),
    })
  }

  const empty = finishedPages(item.data).length === 0
  const full = pages.length >= MAX_PAGES

  return (
    <>
      <PageTitle tab="Social Story | Teacher’s Pet" className="sr-only">
        {item.title}
      </PageTitle>
      <a href="#/stories" className="link inline-flex min-h-11 items-center">
        All Social Stories
      </a>
      <div className="mt-2 flex flex-wrap items-end gap-3">
        <label className="flex-1 basis-80">
          <span className="mb-1 block font-semibold">Story title</span>
          <input
            {...title}
            onFocus={(event) => {
              title.onFocus()
              if (event.target.value === NEW_TITLE) event.target.select()
            }}
            className="field text-xl font-bold"
            maxLength={MAX_TITLE}
          />
        </label>
        <div className="flex w-full gap-3 sm:w-auto">
          <button className="button flex-1 whitespace-nowrap" disabled={empty} onClick={() => setOpen('reader')}>
            Read on screen
          </button>
          <button className="button button-main flex-1" disabled={empty} onClick={() => setOpen('print')}>
            Print
          </button>
        </div>
      </div>
      <p className="mt-4 max-w-prose text-quiet">
        Changes save as you go. A story can name or show a student, so it’s kept on this device only.
      </p>

      <ol className="mt-6 grid gap-4">
        {pages.map((page, i) => (
          <PageCard
            key={page.id}
            page={page}
            number={i + 1}
            total={pages.length}
            startTyping={page.id === added}
            onEdit={(edit) => change((data) => editPage(data, page.id, edit))}
            onMove={(by) => move(page.id, by)}
            onDelete={() => void remove(page, i)}
          />
        ))}
      </ol>
      {full ? (
        <p className="mt-5">This story has {MAX_PAGES} pages, which is the most it can hold.</p>
      ) : (
        <div className="mt-5 flex flex-wrap gap-3">
          <button className="button flex-1 sm:flex-none" onClick={add}>
            Add a page
          </button>
          <PhotoButton multiple className="button flex-1 sm:flex-none" onPhotos={(images) => change((data) => addPhotos(data, images))}>
            Add several photos
          </PhotoButton>
        </div>
      )}

      {open === 'reader' && <StoryReader item={item} onClose={() => setOpen(null)} />}
      {open === 'print' && (
        <StoryPrint
          item={item}
          onLayout={(edit) => void tryChange((data) => ({ ...data, layout: { ...data.layout, ...edit } }))}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  )
}
