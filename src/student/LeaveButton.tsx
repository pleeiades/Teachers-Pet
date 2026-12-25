import { useEffect, useRef, useState } from 'react'
import { Dialog } from '../app/Dialog.tsx'
import { getSetting } from '../storage/db.ts'

const HOLD = 1_500

/** Leaves after a press-and-hold, then the PIN if the teacher chose one. */
export function LeaveButton({ onLeave }: { onLeave: () => void }) {
  const [holding, setHolding] = useState(false)
  const [pin, setPin] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const start = () => {
    clearTimeout(timer.current)
    setHolding(true)
    timer.current = setTimeout(async () => {
      setHolding(false)
      // If the setting can't be read, the teacher must still be able to leave.
      const setting = await getSetting('studentView').catch(() => null)
      if (setting?.pin) setPin(setting.pin)
      else onLeave()
    }, HOLD)
  }
  const stop = () => {
    clearTimeout(timer.current)
    setHolding(false)
  }

  return (
    <>
      <button
        className="relative min-h-12 min-w-36 overflow-hidden rounded-lg border-2 border-quiet bg-paper px-4 text-sm font-semibold"
        onPointerDown={(event) => event.button === 0 && start()}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(event) => {
          if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return
          event.preventDefault()
          start()
        }}
        onKeyUp={stop}
        onBlur={stop}
      >
        <span
          aria-hidden="true"
          className={`absolute inset-0 origin-left bg-line ${holding ? 'scale-x-100 transition-transform ease-linear' : 'scale-x-0'}`}
          style={{ transitionDuration: `${HOLD}ms` }}
        />
        <span className="relative">{holding ? 'Keep holding' : 'Hold to leave'}</span>
      </button>
      {pin && <PinDialog pin={pin} onLeave={onLeave} onClose={() => setPin(null)} />}
    </>
  )
}

function PinDialog({ pin, onLeave, onClose }: { pin: string; onLeave: () => void; onClose: () => void }) {
  const [typed, setTyped] = useState('')
  const [wrong, setWrong] = useState(false)
  return (
    <Dialog label="Leave this page" className="max-w-sm" onClose={onClose}>
      <label className="block">
        <span className="font-semibold">Teacher’s PIN</span>
        <input
          data-focus
          className="field mt-1 text-center font-student text-2xl tracking-[0.5em]"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={typed}
          onChange={(event) => {
            const next = event.target.value.replace(/\D/g, '')
            if (next === pin) return onLeave()
            setWrong(next.length === 4)
            setTyped(next.length === 4 ? '' : next)
          }}
        />
      </label>
      <p role="alert" className="mt-2 min-h-6 font-semibold text-alert">
        {wrong && 'That isn’t the PIN. Try again.'}
      </p>
      <p className="mt-1 text-sm text-quiet">
        Forgotten it? Close Teacher’s Pet, open it again from its icon or web address, and choose a new one.
      </p>
      <button className="button mt-4 w-full" onClick={onClose}>
        Stay here
      </button>
    </Dialog>
  )
}
