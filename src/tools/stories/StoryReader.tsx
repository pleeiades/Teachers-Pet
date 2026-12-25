import { useState } from 'react'
import { AssetImage } from '../../storage/AssetImage.tsx'
import type { Item } from '../../storage/types.ts'
import { FullScreen } from './FullScreen.tsx'
import { finishedPages } from './pages.ts'

/** One page at a time, for reading with a student. Nothing about the reading is saved. */
export function StoryReader({ item, onClose }: { item: Item<'story'>; onClose: () => void }) {
  const pages = finishedPages(item.data)
  const [at, setAt] = useState(0)
  const page = pages[Math.min(at, pages.length - 1)]
  if (!page) return null
  const last = at >= pages.length - 1
  const long = page.sentence.length > 160

  return (
    <FullScreen label={item.title} onClose={onClose}>
      <div
        className="story-reader"
        data-lettering={item.data.layout.lettering}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight' && !last) setAt(at + 1)
          if (event.key === 'ArrowLeft' && at > 0) setAt(at - 1)
        }}
      >
        <div className="flex items-center justify-between gap-4">
          <p className="text-quiet">
            Page {at + 1} of {pages.length}
          </p>
          <button className="button button-small" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="story-reader-page" aria-live="polite">
          {page.image && (
            <div className="story-reader-photo">
              <AssetImage key={page.id} id={page.image} alt={page.sentence ? '' : 'Photo'} className="h-full w-full object-contain" />
            </div>
          )}
          {page.sentence && (
            <p className="story-words" data-long={long} tabIndex={long ? 0 : undefined}>
              {page.sentence}
            </p>
          )}
        </div>
        <div className="mx-auto flex w-full max-w-2xl gap-3">
          <button className="button min-h-16 flex-1 text-xl" disabled={at === 0} onClick={() => setAt(at - 1)}>
            Back
          </button>
          <button
            autoFocus
            className="button button-main min-h-16 flex-1 text-xl"
            onClick={() => (last ? onClose() : setAt(at + 1))}
          >
            {last ? 'Finish' : 'Next'}
          </button>
        </div>
        <p className="text-center text-sm text-quiet">This story doesn’t remember what you tap.</p>
      </div>
    </FullScreen>
  )
}
