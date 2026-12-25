import { useEffect, useMemo, useRef, useState } from 'react'
import { count } from '../../app/dates.ts'
import { attempt } from '../../app/toast.ts'
import { deliverFile } from '../../backup/deliver.ts'
import { startPage } from '../../print/draw.ts'
import type { Item } from '../../storage/types.ts'
import { PAPER, drawPage, getReady, topicPdf, type Look } from './draw.ts'
import { planPages, type Printable, type SheetPage } from './sheets.ts'

const FILE_NAMES = { cards: 'flash cards', wall: 'word wall', worksheets: 'worksheets' }

/** Shows each page as it will print, drawn by the same code, and saves them as one PDF. */
export function PrintPreview({ item, what }: { item: Item<'topic'>; what: Printable }) {
  const { data, title } = item
  const pages = useMemo(() => planPages(data, what), [data, what])
  const pictures = usePictures(item)
  const look = useMemo(
    () => pictures && { title, lettering: data.print.lettering, pictures },
    [title, data.print.lettering, pictures],
  )

  if (pages.length === 0) {
    return (
      <p className="text-quiet">
        {what === 'worksheets' && data.print.worksheets.length === 0
          ? 'Tick a worksheet to see it here.'
          : 'There’s nothing to print yet. Give some words a picture first.'}
      </p>
    )
  }
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {/* Starts again when anything changes, so an old file is never handed over. */}
        <PdfButton key={`${item.updatedAt} ${what}`} item={item} what={what} pages={pages} />
        <p>{count(pages.length, 'A4 page')}</p>
      </div>
      <ol
        tabIndex={0}
        aria-label="Pages to print"
        className="mt-4 flex gap-4 overflow-x-auto pb-4 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))] sm:overflow-visible sm:p-0"
      >
        {pages.map((page, i) => (
          <li key={i} className="w-60 shrink-0 sm:w-auto">
            <PagePreview page={page} look={look} label={`Page ${i + 1} of ${pages.length}`} />
          </li>
        ))}
      </ol>
    </div>
  )
}

function PagePreview({ page, look, label }: { page: SheetPage; look: Look | null; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!look) return
    // Drawn at the size it's shown, or the browser shrinks thin lines away.
    const dotsPerMm = (canvas.current!.clientWidth * devicePixelRatio) / PAPER.width
    drawPage(startPage(canvas.current!, PAPER, Math.min(4, Math.max(1, dotsPerMm))), page, look)
  }, [page, look])
  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={label}
      className="block w-full border border-line bg-paper"
      style={{ aspectRatio: `${PAPER.width} / ${PAPER.height}` }}
    />
  )
}

/** Null until they're all open. Keeps showing the old ones while new ones open. */
function usePictures(item: Item<'topic'>): Look['pictures'] | null {
  const [pictures, setPictures] = useState<Look['pictures'] | null>(null)
  const { words } = item.data
  const wanted = words.map((entry) => entry.image).join()
  const latest = useRef(words)
  useEffect(() => {
    latest.current = words
  }, [words])
  useEffect(() => {
    let gone = false
    getReady(latest.current).then(
      (ready) => !gone && setPictures(ready),
      (error: unknown) => console.warn(error),
    )
    return () => {
      gone = true
    }
  }, [wanted])
  return pictures
}

function PdfButton({ item, what, pages }: { item: Item<'topic'>; what: Printable; pages: SheetPage[] }) {
  const [busy, setBusy] = useState(false)
  /** Made, but the browser wants another press before it will open the share sheet. */
  const [waiting, setWaiting] = useState<File | null>(null)

  const save = async () => {
    setBusy(true)
    await attempt(async () => {
      const { title, data } = item
      const file =
        waiting ??
        (await topicPdf(`${title} ${FILE_NAMES[what]}`, pages, data.words, { title, lettering: data.print.lettering }))
      try {
        await deliverFile(file)
        setWaiting(null)
      } catch (error) {
        // A long PDF can take more time than a press is good for.
        if (!(error instanceof DOMException && error.name === 'NotAllowedError') || waiting) throw error
        setWaiting(file)
      }
    }, 'The PDF couldn’t be made. Try again.')
    setBusy(false)
  }

  return (
    <button className="button button-main" disabled={busy} onClick={() => void save()}>
      {busy ? 'Making the PDF…' : waiting ? 'It’s ready. Save the PDF' : 'Get a PDF to print'}
    </button>
  )
}
