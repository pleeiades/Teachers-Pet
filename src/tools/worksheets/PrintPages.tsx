import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CREDIT } from '../../print/draw.ts'
import { Glyph, markStyle } from './Glyph.tsx'
import { COLOURS, loadFont, needsCredit } from './look.ts'
import type { Look, Mark, WorksheetPage } from './model.ts'
import { loadImage } from './pageImage.ts'
import { placeOnA4 } from './paper.ts'

interface Props {
  pages: WorksheetPage[]
  marks: Mark[]
  look: Look
  onReady: () => void
  onFail: (error: unknown) => void
}

/** Every page at paper size, as it was when Print was pressed. Only the printer sees it, and it waits for the pictures so none print blank. */
export function PrintPages({ pages, marks, look, onReady, onFail }: Props) {
  const [ready, setReady] = useState<{ pages: string[]; pictures: Map<string, string> } | null>(null)
  const callbacks = useRef({ onReady, onFail })
  const paper = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const made: string[] = []
    let gone = false
    const url = (blob: Blob) => {
      made.push(URL.createObjectURL(blob))
      return made.at(-1)!
    }
    const load = async () => {
      const images = [...new Set(marks.flatMap((mark) => mark.picture?.image ?? []))]
      const [blobs, pictures] = await Promise.all([
        Promise.all(pages.map((page) => loadImage(page.image))),
        Promise.all(images.map(loadImage)),
        loadFont(look.font, marks),
      ])
      if (gone) return
      setReady({ pages: blobs.map(url), pictures: new Map(images.map((image, i) => [image, url(pictures[i]!)])) })
    }
    load().catch((error: unknown) => !gone && callbacks.current.onFail(error))
    return () => {
      gone = true
      made.forEach((each) => URL.revokeObjectURL(each))
    }
  }, [pages, marks, look])

  useEffect(() => {
    if (!ready) return
    let gone = false
    Promise.all(Array.from(paper.current!.querySelectorAll('img'), (image) => image.decode())).then(
      () => !gone && callbacks.current.onReady(),
      (error: unknown) => !gone && callbacks.current.onFail(error),
    )
    return () => {
      gone = true
    }
  }, [ready])

  return createPortal(
    <div ref={paper} className="print-pages">
      {ready?.pages.map((url, index) => {
        const { paper: size, x, y, width, height } = placeOnA4(pages[index]!)
        const here = marks.filter((mark) => mark.page === index)
        return (
          <div key={url} className={`print-page ${size.width > size.height ? 'print-page-wide' : ''}`}>
            <div
              className="print-sheet"
              style={{ left: `${x}mm`, top: `${y}mm`, width: `${width}mm`, height: `${height}mm`, '--pen': COLOURS[look.colour].value }}
            >
              <img src={url} alt="" />
              {here.map((mark) => (
                <span key={mark.id} className="mark" style={markStyle(mark)}>
                  <Glyph
                    symbol={mark.symbol}
                    picture={mark.picture}
                    font={look.font}
                    src={mark.picture && ready.pictures.get(mark.picture.image)}
                  />
                </span>
              ))}
            </div>
            {needsCredit(here) && <p className="print-credit">{CREDIT}</p>}
          </div>
        )
      })}
    </div>,
    document.body,
  )
}
