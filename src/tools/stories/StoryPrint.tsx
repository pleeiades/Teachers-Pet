import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { count } from '../../app/dates.ts'
import type { Item } from '../../storage/types.ts'
import { Choice } from './Choice.tsx'
import { FullScreen } from './FullScreen.tsx'
import type { StoryLayout } from './model.ts'
import { needsCredit, toSheets } from './sheets.ts'
import { StorySheet } from './StorySheet.tsx'

export function StoryPrint({
  item,
  onLayout,
  onClose,
}: {
  item: Item<'story'>
  onLayout: (change: Partial<StoryLayout>) => void
  onClose: () => void
}) {
  const { layout } = item.data
  const printed = useRef<HTMLDivElement>(null)
  const [preparing, setPreparing] = useState(false)
  const sheets = toSheets(item.data)
  const credit = needsCredit(item.data)
  const pages = sheets.map((slots, i) => (
    <StorySheet key={i} slots={slots} title={item.title} layout={layout} credit={credit && i === sheets.length - 1} />
  ))

  const print = async () => {
    setPreparing(true)
    await photosReady(printed.current!)
    setPreparing(false)
    // Browsers suggest the tab's title as the PDF's name. It goes back straight
    // after, so the story's title doesn't stay in the browser's history.
    const tab = document.title
    document.title = item.title
    addEventListener('afterprint', () => (document.title = tab), { once: true })
    window.print()
  }

  return (
    <>
      <FullScreen label="Print this story" onClose={onClose}>
        <div className="story-print-screen">
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl font-bold">Print</h2>
              <button className="button button-small" onClick={onClose}>
                Close
              </button>
            </div>
            <Choice
              label="Story pages on each sheet"
              value={layout.perSheet}
              options={{ one: '1', two: '2', four: '4' }}
              onChange={(perSheet) => onLayout({ perSheet })}
            />
            <Choice
              label="Text size"
              value={layout.textSize}
              options={{ medium: 'Medium', large: 'Large', 'extra-large': 'Extra large' }}
              onChange={(textSize) => onLayout({ textSize })}
            />
            <Choice
              label="Lettering, on paper and on screen"
              value={layout.lettering}
              options={{ plain: 'Plain', handwriting: 'Queensland handwriting' }}
              onChange={(lettering) => onLayout({ lettering })}
            />
            <label className="flex min-h-11 items-center gap-3 font-semibold">
              <input
                type="checkbox"
                className="size-6 accent-ink"
                checked={layout.titlePage}
                onChange={(event) => onLayout({ titlePage: event.target.checked })}
              />
              Start with a title page
            </label>
            <div>
              <button className="button button-main w-full" disabled={preparing} onClick={() => void print()}>
                {preparing ? 'Getting photos ready…' : `Print ${count(sheets.length, 'A4 sheet')}`}
              </button>
              <p className="mt-3 text-sm text-quiet">To keep a PDF, choose “Save as PDF” where you pick the printer.</p>
              <p className="mt-2 text-sm">
                <strong>Prints and PDFs aren’t locked.</strong> If this story names or shows a student, share it
                only with people who need it.
              </p>
            </div>
          </div>
          <div className="story-preview" role="region" aria-label="Preview" tabIndex={0}>
            {pages}
          </div>
        </div>
      </FullScreen>
      {createPortal(
        <div ref={printed} className="story-print">
          {pages}
        </div>,
        document.body,
      )}
    </>
  )
}

/** Waits for every photo to load, so none prints as a gap. Gives up on one that can't be shown. */
async function photosReady(sheets: HTMLElement): Promise<void> {
  const expected = sheets.querySelectorAll('.story-slot-photo').length
  const giveUpAt = Date.now() + 5_000
  while (sheets.querySelectorAll('img').length < expected && Date.now() < giveUpAt) {
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  await Promise.allSettled([...sheets.querySelectorAll('img')].map((img) => img.decode()))
}
