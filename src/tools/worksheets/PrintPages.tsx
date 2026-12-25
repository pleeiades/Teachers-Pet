import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Glyph, markStyle } from './Glyph.tsx'
import type { Mark, WorksheetPage } from './model.ts'
import { loadPage } from './pageImage.ts'
import { placeOnA4 } from './paper.ts'

interface Props {
  pages: WorksheetPage[]
  marks: Mark[]
  onReady: () => void
  onFail: (error: unknown) => void
}

/** Every page at paper size, as it was when Print was pressed. Only the printer sees it, and it waits for the pictures so none print blank. */
export function PrintPages({ pages, marks, onReady, onFail }: Props) {
  const [urls, setUrls] = useState<string[]>([])
  const callbacks = useRef({ onReady, onFail })
  const waiting = useRef(pages.length)

  useEffect(() => {
    let made: string[] = []
    let gone = false
    Promise.all(pages.map(loadPage)).then(
      (blobs) => {
        if (gone) return
        made = blobs.map((blob) => URL.createObjectURL(blob))
        waiting.current = made.length
        setUrls(made)
      },
      (error: unknown) => !gone && callbacks.current.onFail(error),
    )
    return () => {
      gone = true
      made.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [pages])

  return createPortal(
    <div className="print-pages">
      {urls.map((url, index) => {
        const { paper, x, y, width, height } = placeOnA4(pages[index]!)
        return (
          <div key={url} className={`print-page ${paper.width > paper.height ? 'print-page-wide' : ''}`}>
            <div
              className="print-sheet"
              style={{ left: `${x}mm`, top: `${y}mm`, width: `${width}mm`, height: `${height}mm` }}
            >
              <img
                src={url}
                alt=""
                onLoad={() => {
                  waiting.current -= 1
                  if (waiting.current === 0) callbacks.current.onReady()
                }}
              />
              {marks
                .filter((mark) => mark.page === index)
                .map((mark) => (
                  <span key={mark.id} className="mark" style={markStyle(mark)}>
                    <Glyph symbol={mark.symbol} />
                  </span>
                ))}
            </div>
          </div>
        )
      })}
    </div>,
    document.body,
  )
}
