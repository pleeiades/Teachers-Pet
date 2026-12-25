import { useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { Glyph } from './Glyph.tsx'
import { binIcon, gripIcon } from './icons.tsx'
import { SYMBOLS, type MathsSymbol } from './model.ts'
import { SIZES } from './sizes.ts'

const NAMES: Partial<Record<MathsSymbol, string>> = {
  '+': 'plus',
  '−': 'minus',
  '×': 'times',
  '÷': 'divided by',
  '=': 'equals',
}
const OPERATIONS: readonly MathsSymbol[] = ['+', '−', '×', '÷']
export const nameOf = (symbol: MathsSymbol) => NAMES[symbol] ?? symbol

interface Props {
  ref: RefObject<HTMLDivElement | null>
  /** The symbol waiting for a place on the page. */
  picked: MathsSymbol | null
  size: number
  hint: string
  canRemove: boolean
  /** An existing symbol is being held over the keypad, and letting go removes it. */
  removing: boolean
  onSize: (share: number) => void
  onDragKey: (event: PointerEvent, symbol: MathsSymbol) => void
  onPressKey: (symbol: MathsSymbol, withKeyboard: boolean) => void
  onRemove: () => void
}

/** Floats over the page on computers and tablets, and sits along the bottom on phones. */
export function Keypad(props: Props) {
  const { ref, picked, size, hint, canRemove, removing, onSize, onDragKey, onPressKey, onRemove } = props
  const { style, handle } = useFloating(ref)

  return (
    <div ref={ref} role="group" aria-label="Maths keypad" className="keypad" style={style} data-removing={removing || undefined}>
      <button className="keypad-handle" aria-label="Move keypad" {...handle}>
        {gripIcon}
        Move keypad
      </button>
      <div role="group" aria-label="Size" className="keypad-sizes">
        {SIZES.map(({ label, name, share }) => (
          <button
            key={label}
            className="keypad-size"
            aria-label={`${label}, ${name.toLowerCase()}`}
            aria-pressed={Math.abs(share - size) < 0.0001}
            onClick={() => onSize(share)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="keypad-keys">
        {[...SYMBOLS.slice(1, 10), SYMBOLS[0], ...SYMBOLS.slice(10)].map((symbol) => (
          <button
            key={symbol}
            className={`key ${OPERATIONS.includes(symbol) ? 'key-operation' : ''}`}
            aria-label={nameOf(symbol)}
            aria-pressed={symbol === picked}
            onPointerDown={(event) => onDragKey(event, symbol)}
            onClick={(event) => onPressKey(symbol, event.detail === 0)}
          >
            <Glyph symbol={symbol} />
          </button>
        ))}
        <button className="key key-remove" aria-label="Remove" disabled={!canRemove} onClick={onRemove}>
          {binIcon}
        </button>
      </div>
      <p role="status" className="keypad-hint">
        {hint}
      </p>
    </div>
  )
}

const STEP = 32

function useFloating(ref: RefObject<HTMLDivElement | null>) {
  /** Null until it's moved, which leaves it in the bottom right corner. */
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)

  const place = () => {
    const keypad = ref.current!
    return { x: keypad.offsetLeft, y: keypad.offsetTop }
  }
  const moveTo = (x: number, y: number) => {
    const keypad = ref.current!
    const room = keypad.offsetParent!
    setAt({
      x: Math.max(0, Math.min(x, room.clientWidth - keypad.offsetWidth)),
      y: Math.max(0, Math.min(y, room.clientHeight - keypad.offsetHeight)),
    })
  }

  return {
    // The clamp keeps it in reach if the window shrinks or a tablet is turned.
    style: at
      ? { left: `clamp(0px, ${at.x}px, 100% - var(--keypad-width))`, top: `clamp(0px, ${at.y}px, 100% - 8rem)`, right: 'auto', bottom: 'auto' }
      : undefined,
    handle: {
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        if (event.button !== 0) return
        const button = event.currentTarget
        const start = place()
        const from = { x: event.clientX, y: event.clientY }
        button.setPointerCapture(event.pointerId)
        const move = (to: globalThis.PointerEvent) =>
          moveTo(start.x + to.clientX - from.x, start.y + to.clientY - from.y)
        button.addEventListener('pointermove', move)
        button.addEventListener('lostpointercapture', () => button.removeEventListener('pointermove', move), { once: true })
      },
      onKeyDown: (event: KeyboardEvent) => {
        const across = { ArrowLeft: -STEP, ArrowRight: STEP }[event.key] ?? 0
        const down = { ArrowUp: -STEP, ArrowDown: STEP }[event.key] ?? 0
        if (!across && !down) return
        event.preventDefault()
        const { x, y } = place()
        moveTo(x + across, y + down)
      },
    },
  }
}
