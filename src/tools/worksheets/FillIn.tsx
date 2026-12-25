import { useLayoutEffect, useRef, useState } from 'react'
import { attempt, showToast } from '../../app/toast.ts'
import { deliverFile, usesShareSheet } from '../../backup/deliver.ts'
import { changeItem } from '../../storage/items.ts'
import type { Item } from '../../storage/types.ts'
import { turnMark } from './edits.ts'
import { worksheetPdf } from './exportPdf.ts'
import { Glyph } from './Glyph.tsx'
import { Keypad } from './Keypad.tsx'
import { COLOURS, FIRST_LOOK, labelOf, sameStamp } from './look.ts'
import { MAX_MARKS, MAX_PAGES, type Look, type Mark, type Stamp, type WorksheetPage } from './model.ts'
import { turnPage } from './pageImage.ts'
import { PrintPages } from './PrintPages.tsx'
import { SetUp } from './SetUp.tsx'
import { Sheet } from './Sheet.tsx'
import { TopBar } from './TopBar.tsx'
import { ACCEPT, useImport } from './useImport.ts'
import { useSymbolDrag } from './useSymbolDrag.ts'
import { useWorksheet } from './useWorksheet.ts'
import { ViewBar } from './ViewBar.tsx'

const onPage = (value: number) => Math.min(1, Math.max(0, value))

/** The page with its keypad. It fills the screen, so a student has nothing else to press by accident. */
export function FillIn({ item, starting }: { item: Item<'worksheet'>; starting: boolean }) {
  const { pages, look = FIRST_LOOK } = item.data
  const [settingUp, setSettingUp] = useState<'start' | 'change' | null>(starting ? 'start' : null)
  const { marks, commit, undo, redo, forgetEdits } = useWorksheet(item)
  const [wantedPage, setWantedPage] = useState(0)
  // New pages take a moment to arrive from storage.
  const pageIndex = Math.min(wantedPage, pages.length - 1)
  const [zoom, setZoom] = useState(1)
  const [size, setSize] = useState(item.data.symbolSize)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focusOn, setFocusOn] = useState<string | null>(null)
  const [picked, setPicked] = useState<Stamp | null>(null)
  const [printing, setPrinting] = useState<{ pages: WorksheetPage[]; marks: Mark[]; look: Look; run: number } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [readyPdf, setReadyPdf] = useState<File | null>(null)
  const adding = useImport(item)

  const sheet = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const keypad = useRef<HTMLDivElement>(null)
  const filePicker = useRef<HTMLInputElement>(null)

  const page = pages[pageIndex]!
  const selected = marks.find((mark) => mark.id === selectedId) ?? null

  const place = ({ symbol, picture }: Stamp, x: number, y: number) => {
    if (marks.length >= MAX_MARKS) {
      showToast('This worksheet is full. Make another one for the rest.')
      return null
    }
    const mark: Mark = { id: crypto.randomUUID(), page: pageIndex, symbol, x: onPage(x), y: onPage(y), size, ...(picture && { picture }) }
    commit({ before: [], after: [mark] })
    return mark
  }
  const move = (mark: Mark, x: number, y: number, key?: string) =>
    commit({ before: [mark], after: [{ ...mark, x: onPage(x), y: onPage(y) }], key })
  const remove = (mark: Mark) => {
    commit({ before: [mark], after: [] })
    setSelectedId(null)
    sheet.current?.focus({ preventScroll: true })
  }

  const { dragging, overKeypad, startDrag, ghostRef, wasDrag } = useSymbolDrag({ page: sheet, scroller, keypad }, ({ mark, ...stamp }, drop) => {
    setPicked(null)
    if (mark) {
      if (drop.on === 'page') {
        move(mark, drop.x, drop.y)
        setSelectedId(mark.id)
      } else if (drop.on === 'keypad') remove(mark)
    } else if (drop.on === 'page') {
      place(stamp, drop.x, drop.y)
      setSelectedId(null)
    }
  })

  const pressKey = (stamp: Stamp, withKeyboard: boolean) => {
    if (wasDrag() && !withKeyboard) return
    setSelectedId(null)
    if (!withKeyboard) return setPicked(sameStamp(picked, stamp) ? null : stamp)
    // Without a pointer there's nothing to tap with, so it starts in the middle of what's showing.
    const middle = visibleMiddle(sheet.current!, scroller.current!)
    const mark = place(stamp, middle.x, middle.y)
    if (!mark) return
    setPicked(null)
    setFocusOn(mark.id)
    setSelectedId(mark.id)
  }

  const chooseSize = (share: number) => {
    setSize(share)
    if (selected) commit({ before: [selected], after: [{ ...selected, size: share }] })
    void attempt(
      () => changeItem(item.id, 'worksheet', (data) => ({ ...data, symbolSize: share })),
      'The size couldn’t be saved.',
    )
  }

  const goToPage = (index: number) => {
    setWantedPage(index)
    setSelectedId(null)
    scroller.current?.scrollTo(0, 0)
  }

  const turn = async () => {
    setBusy('Turning the page.')
    await attempt(async () => {
      const turned = await turnPage(page)
      await changeItem(item.id, 'worksheet', (data) => ({
        ...data,
        pages: data.pages.map((each, i) => (i === pageIndex ? turned : each)),
        marks: data.marks.map((mark) => (mark.page === pageIndex ? turnMark(mark, page) : mark)),
      }))
      forgetEdits()
    }, 'The page couldn’t be turned.')
    setBusy(null)
  }

  const savePdf = async () => {
    setBusy('Making the PDF.')
    const file = await attempt(() => worksheetPdf(item.title, pages, marks, look), 'The PDF couldn’t be made.')
    setBusy(null)
    if (!file) return
    // Share sheets only open straight after a press, and making the file takes too long for that.
    if (usesShareSheet(file)) setReadyPdf(file)
    else await attempt(() => deliverFile(file), 'The PDF couldn’t be saved.')
  }

  const hint = picked
    ? `Tap the page where ${labelOf(picked)} goes.`
    : selected
      ? 'Drag it to move it, or press the bin.'
      : 'Drag one onto the page, or tap it and then tap the page.'
  const message = busy ?? adding.progress

  return (
    <div className="full-screen flex flex-col bg-room">
      <TopBar
        title={item.title}
        undo={undo}
        redo={redo}
        onPrint={() => setPrinting({ pages, marks, look, run: Date.now() })}
        menu={[
          { label: 'Keypads, font and colour', run: () => setSettingUp('change') },
          { label: 'Save as PDF', run: () => void savePdf(), disabled: busy !== null },
          { label: 'Add pages', run: () => filePicker.current?.click(), disabled: message !== null || pages.length >= MAX_PAGES },
          { label: 'Turn this page', run: () => void turn(), disabled: busy !== null },
          {
            label: 'Clear everything on the pages',
            run: () => commit({ before: marks, after: [] }),
            disabled: marks.length === 0,
          },
        ]}
      />
      <input
        ref={filePicker}
        type="file"
        hidden
        aria-label="Add pages"
        accept={ACCEPT}
        multiple
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = ''
          const next = pages.length
          void adding.add(files).then((added) => added && goToPage(next))
        }}
      />
      <div role="status">{message && <p className="notice">{message}</p>}</div>
      {adding.problem && (
        <Notice text={adding.problem} alert onClose={adding.clearProblem} />
      )}
      {readyPdf && (
        <Notice text="Your PDF is ready." onClose={() => setReadyPdf(null)}>
          <button
            className="button button-small button-main"
            onClick={() =>
              void attempt(() => deliverFile(readyPdf), 'The PDF couldn’t be saved.').then((done) => done && setReadyPdf(null))
            }
          >
            Choose where to save
          </button>
        </Notice>
      )}

      <div className="workspace">
        <div className="relative flex min-h-0 flex-1 flex-col">
          <Scroller ref={scroller} zoom={zoom}>
            <Sheet
              key={pageIndex}
              ref={sheet}
              page={page}
              number={pageIndex + 1}
              marks={marks.filter((mark) => mark.page === pageIndex)}
              look={look}
              selected={selectedId}
              lifted={dragging?.mark?.id ?? null}
              focusOn={focusOn}
              placing={picked !== null}
              onGrab={(event, mark) => startDrag(event, { symbol: mark.symbol, picture: mark.picture, mark, size: mark.size })}
              onTap={({ x, y }, mark) => {
                if (wasDrag()) return
                if (picked) {
                  place(picked, x, y)
                  setPicked(null)
                } else setSelectedId(mark?.id ?? null)
              }}
              onSelect={setSelectedId}
              onNudge={(mark, x, y) => move(mark, x, y, `nudge ${mark.id}`)}
              onRemove={remove}
            />
          </Scroller>
          <ViewBar page={pageIndex} pages={pages.length} zoom={zoom} onPage={goToPage} onZoom={setZoom} />
        </div>
        <Keypad
          ref={keypad}
          look={look}
          picked={picked}
          size={selected?.size ?? size}
          hint={hint}
          canRemove={selected !== null}
          removing={overKeypad && dragging?.mark != null}
          onSize={chooseSize}
          onDragKey={(event, stamp) => startDrag(event, { ...stamp, mark: null, size })}
          onPressKey={pressKey}
          onRemove={() => selected && remove(selected)}
        />
      </div>
      {dragging && (
        <div ref={ghostRef} className="ghost" style={{ '--size': `${dragging.height}px`, color: COLOURS[look.colour].value }}>
          <Glyph symbol={dragging.symbol} picture={dragging.picture} font={look.font} />
        </div>
      )}
      {settingUp && (
        <SetUp id={item.id} look={look} starting={settingUp === 'start'} onClose={() => setSettingUp(null)} />
      )}
      {printing && (
        <PrintPages
          key={printing.run}
          pages={printing.pages}
          marks={printing.marks}
          look={printing.look}
          onReady={() => print()}
          onFail={() => showToast('The pages couldn’t be made ready to print.')}
        />
      )}
    </div>
  )
}

function Notice({ text, alert, onClose, children }: { text: string; alert?: boolean; onClose: () => void; children?: React.ReactNode }) {
  return (
    <div role={alert ? 'alert' : 'status'} className="notice">
      <span className={alert ? 'font-semibold text-alert' : ''}>{text}</span>
      {children}
      <button className="button button-small" onClick={onClose}>
        Close
      </button>
    </div>
  )
}

/** Scrolls the page, and keeps the same spot in the middle when the zoom changes. */
function Scroller({ ref, zoom, children }: { ref: React.RefObject<HTMLDivElement | null>; zoom: number; children: React.ReactNode }) {
  const middle = useRef({ x: 0.5, y: 0 })
  useLayoutEffect(() => {
    const box = ref.current!
    box.scrollLeft = middle.current.x * box.scrollWidth - box.clientWidth / 2
    box.scrollTop = middle.current.y * box.scrollHeight - box.clientHeight / 2
  }, [ref, zoom])
  return (
    <div
      ref={ref}
      className="scroller"
      style={{ '--zoom': String(zoom) }}
      onScroll={(event) => {
        const box = event.currentTarget
        middle.current = {
          x: (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth,
          y: (box.scrollTop + box.clientHeight / 2) / box.scrollHeight,
        }
      }}
    >
      {children}
    </div>
  )
}

function visibleMiddle(sheet: HTMLElement, scroller: HTMLElement) {
  const page = sheet.getBoundingClientRect()
  const view = scroller.getBoundingClientRect()
  const x = (Math.max(page.left, view.left) + Math.min(page.right, view.right)) / 2
  const y = (Math.max(page.top, view.top) + Math.min(page.bottom, view.bottom)) / 2
  return { x: (x - page.left) / page.width, y: (y - page.top) / page.height }
}
