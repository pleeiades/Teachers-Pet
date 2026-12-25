import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import type { Mark, MathsSymbol } from './model.ts'

/** Moving less than this is a tap, because fingers wobble. */
const TAP_DISTANCE = 8

export interface Dragging {
  symbol: MathsSymbol
  /** The symbol being moved, or null for a new one from the keypad. */
  mark: Mark | null
  /** Height on the screen, in pixels. */
  height: number
}

export type Drop = { on: 'page'; x: number; y: number } | { on: 'keypad' } | { on: 'nothing' }

interface Areas {
  page: RefObject<HTMLElement | null>
  scroller: RefObject<HTMLElement | null>
  keypad: RefObject<HTMLElement | null>
}

/**
 * Drags a symbol from the keypad, or one already on the page. Pointer events are
 * used because the browser's own drag and drop doesn't work with touch.
 */
export function useSymbolDrag({ page, scroller, keypad }: Areas, onDrop: (dragging: Dragging, drop: Drop) => void) {
  const [dragging, setDragging] = useState<Dragging | null>(null)
  const [overKeypad, setOverKeypad] = useState(false)
  const ghost = useRef<HTMLDivElement>(null)
  const position = useRef({ x: 0, y: 0 })
  const moved = useRef(false)
  const stop = useRef<AbortController>(null)
  const dropped = useRef(onDrop)
  useEffect(() => {
    dropped.current = onDrop
  })
  useEffect(() => () => stop.current?.abort(), [])

  const moveGhost = useCallback(() => {
    const { x, y } = position.current
    if (ghost.current) ghost.current.style.transform = `translate(${x}px, ${y}px)`
  }, [])

  const whereIs = (x: number, y: number): Drop => {
    // The keypad floats above the page, so it comes first.
    if (isInside(keypad.current, x, y)) return { on: 'keypad' }
    if (!isInside(page.current, x, y) || !isInside(scroller.current, x, y)) return { on: 'nothing' }
    const box = page.current!.getBoundingClientRect()
    return { on: 'page', x: (x - box.left) / box.width, y: (y - box.top) / box.height }
  }

  const startDrag = (event: ReactPointerEvent, item: Omit<Dragging, 'height'> & { size: number }) => {
    moved.current = false
    if (event.button !== 0 || !event.isPrimary || !page.current) return
    const box = page.current.getBoundingClientRect()
    const height = item.size * box.width
    const from = { x: event.clientX, y: event.clientY }
    // A finger would hide the symbol, so it floats above the finger and lands where it's seen.
    const lift = event.pointerType === 'touch' ? height / 2 + 32 : 0
    // Keeps hold of a symbol where the mouse picked it up, so it doesn't jump.
    const grab =
      item.mark && !lift
        ? { x: box.left + item.mark.x * box.width - from.x, y: box.top + item.mark.y * box.height - from.y }
        : { x: 0, y: -lift }
    // Without this a drag that leaves the window would never end.
    event.currentTarget.setPointerCapture(event.pointerId)

    stop.current?.abort()
    const listening = new AbortController()
    stop.current = listening
    const { signal } = listening
    const mine = (other: PointerEvent) => other.pointerId === event.pointerId
    const finish = () => {
      listening.abort()
      setDragging(null)
      setOverKeypad(false)
    }

    addEventListener('pointermove', (move) => {
      if (!mine(move)) return
      if (!moved.current) {
        if (Math.hypot(move.clientX - from.x, move.clientY - from.y) < TAP_DISTANCE) return
        moved.current = true
        setDragging({ symbol: item.symbol, mark: item.mark, height })
      }
      position.current = { x: move.clientX + grab.x, y: move.clientY + grab.y }
      setOverKeypad(whereIs(position.current.x, position.current.y).on === 'keypad')
      moveGhost()
    }, { signal })
    addEventListener('pointerup', (up) => {
      if (!mine(up)) return
      finish()
      if (!moved.current) return
      const { x, y } = position.current
      dropped.current({ symbol: item.symbol, mark: item.mark, height }, whereIs(x, y))
    }, { signal })
    addEventListener('pointercancel', (cancel) => mine(cancel) && finish(), { signal })
    addEventListener('keydown', (key) => key.key === 'Escape' && finish(), { signal })
  }

  return {
    dragging,
    overKeypad,
    startDrag,
    /** Attach to the floating symbol. It is moved directly, because drawing the whole page on each move is slow. */
    ghostRef: useCallback((element: HTMLDivElement | null) => {
      ghost.current = element
      moveGhost()
    }, [moveGhost]),
    /** True for the click a browser sends after a drag, which isn't a tap. */
    wasDrag: () => moved.current,
  }
}

function isInside(element: HTMLElement | null, x: number, y: number): boolean {
  if (!element) return false
  const box = element.getBoundingClientRect()
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
}
