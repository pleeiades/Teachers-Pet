import { type KeyboardEvent, type PointerEvent, type RefObject, useState } from 'react'
import { binIcon, gripIcon } from './icons.tsx'
import { LetterKeys, MathsKeys, PictureKeys, TickKeys, WordKeys, type KeyProps } from './Keys.tsx'
import type { Look } from './model.ts'
import { KEYPAD_NAMES } from './SetUp.tsx'
import { SIZES } from './sizes.ts'

const KEYS = { maths: MathsKeys, letters: LetterKeys, words: WordKeys, pictures: PictureKeys, ticks: TickKeys }

interface Props extends KeyProps {
  ref: RefObject<HTMLDivElement | null>
  size: number
  hint: string
  canRemove: boolean
  /** An existing symbol is being held over the keypad, and letting go removes it. */
  removing: boolean
  onSize: (share: number) => void
  onRemove: () => void
}

/** Floats over the page on computers and tablets, and sits along the bottom on phones. */
export function Keypad(props: Props) {
  const { ref, look, size, hint, canRemove, removing, onSize, onRemove } = props
  const { style, handle } = useFloating(ref)
  const [wanted, setWanted] = useState<Look['keypads'][number] | null>(null)
  const showing = wanted && look.keypads.includes(wanted) ? wanted : look.keypads[0]!
  const Keys = KEYS[showing]

  return (
    <div ref={ref} role="group" aria-label="Keypad" className="keypad" data-keypad={showing} style={style} data-removing={removing || undefined}>
      <button className="keypad-handle" aria-label="Move keypad" {...handle}>
        {gripIcon}
        Move keypad
      </button>
      {look.keypads.length > 1 && (
        <div role="group" aria-label="Choose a keypad" className="keypad-tabs">
          {look.keypads.map((keypad) => (
            <button key={keypad} className="keypad-tab" aria-pressed={keypad === showing} onClick={() => setWanted(keypad)}>
              {KEYPAD_NAMES[keypad].name}
            </button>
          ))}
        </div>
      )}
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
        <Keys {...props} />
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
