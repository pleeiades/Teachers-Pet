import type { KeyboardEvent, MouseEvent, PointerEvent, RefObject } from 'react'
import { AssetImage } from '../../storage/AssetImage.tsx'
import { Glyph, markStyle } from './Glyph.tsx'
import { COLOURS, heightOf, labelOf } from './look.ts'
import type { Look, Mark, WorksheetPage } from './model.ts'

interface Props {
  page: WorksheetPage
  number: number
  marks: Mark[]
  look: Look
  selected: string | null
  /** The symbol being dragged, which is drawn under the pointer instead. */
  lifted: string | null
  /** Takes focus as soon as it appears, so the arrow keys can move it. */
  focusOn: string | null
  /** A symbol has been tapped on the keypad and is waiting for a place. */
  placing: boolean
  ref: RefObject<HTMLDivElement | null>
  onGrab: (event: PointerEvent, mark: Mark) => void
  onTap: (place: { x: number; y: number }, mark: Mark | null) => void
  onSelect: (id: string) => void
  onNudge: (mark: Mark, x: number, y: number) => void
  onRemove: (mark: Mark) => void
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
/** Half of the 44 pixels that a fingertip needs. */
const REACH = 22

export function Sheet(props: Props) {
  const { page, number, marks, look, selected, lifted, focusOn, placing, ref, onGrab, onTap, onSelect, onNudge, onRemove } = props

  /** Small symbols have overlapping touch areas, so the closest one to the finger wins. Words count from their edges. */
  const nearest = (event: MouseEvent): Mark | null => {
    const box = ref.current!.getBoundingClientRect()
    const widths = new Map<string | undefined, number>()
    for (const element of ref.current!.querySelectorAll<HTMLElement>('.mark')) {
      widths.set(element.dataset.id, (element.firstElementChild as HTMLElement).offsetWidth)
    }
    let best: { mark: Mark; distance: number } | null = null
    for (const mark of marks) {
      const across = event.clientX - box.left - mark.x * box.width
      const down = event.clientY - box.top - mark.y * box.height
      const beside = Math.max(0, Math.abs(across) - (widths.get(mark.id) ?? 0) / 2)
      const distance = Math.hypot(beside, down)
      const reach = Math.max(REACH, (heightOf(mark) * box.width) / 2) * Math.SQRT2
      if (distance <= reach && (!best || distance < best.distance)) best = { mark, distance }
    }
    return best?.mark ?? null
  }

  const keyDown = (event: KeyboardEvent, mark: Mark) => {
    const arrow = ARROWS[event.key]
    if (arrow) {
      event.preventDefault()
      const step = event.shiftKey ? 0.002 : 0.01
      onNudge(mark, mark.x + arrow[0] * step, mark.y + (arrow[1] * step * page.width) / page.height)
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      onRemove(mark)
    }
  }

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={`sheet ${placing ? 'sheet-placing' : ''}`}
      style={{ aspectRatio: `${page.width} / ${page.height}`, '--pen': COLOURS[look.colour].value }}
      onPointerDown={(event) => {
        const onMark = (event.target as Element).closest('.mark')
        const mark = !placing && onMark && nearest(event)
        if (mark) onGrab(event, mark)
      }}
      onClick={(event) => {
        // Pressing Enter on a symbol also counts as a click, but has no position.
        if (event.detail === 0) return
        const box = ref.current!.getBoundingClientRect()
        const place = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height }
        onTap(place, placing ? null : nearest(event))
      }}
    >
      <AssetImage id={page.image} alt={`Worksheet page ${number}`} className="sheet-picture" />
      {marks.map((mark) => (
        <button
          key={mark.id}
          className="mark"
          data-id={mark.id}
          style={markStyle(mark)}
          aria-label={`${labelOf(mark)}, ${Math.round(mark.x * 100)}% across and ${Math.round(mark.y * 100)}% down`}
          aria-pressed={mark.id === selected}
          data-lifted={mark.id === lifted || undefined}
          autoFocus={mark.id === focusOn}
          onFocus={(event) => event.currentTarget.matches(':focus-visible') && onSelect(mark.id)}
          onKeyDown={(event) => keyDown(event, mark)}
        >
          <Glyph symbol={mark.symbol} picture={mark.picture} font={look.font} />
        </button>
      ))}
    </div>
  )
}
