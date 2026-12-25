import { useEffect, useState } from 'react'
import { showToast } from '../../app/toast.ts'
import { useStayAwake } from '../useStayAwake.ts'
import { allowSound } from './chime.ts'
import { addMinute, carryOn, describeLeft, MINUTE, pause, phaseOf, timeLeft, type Clock } from './clock.ts'
import { Blocks, Circle, Finished } from './Pictures.tsx'
import { setTimer, type RunningTimer } from './running.ts'

/** What the class watches. Nothing flashes, and the end is a change of picture and words. */
export function TimerView({ timer }: { timer: RunningTimer }) {
  const { clock, picture, numbers, now: doing, next } = timer
  const time = useNow(clock)
  const left = timeLeft(clock, time)
  const phase = phaseOf(clock, time)
  const done = phase === 'done'
  const paused = clock.endsAt === null && !done
  useStayAwake(!paused && !done)

  const Picture = picture === 'blocks' ? Blocks : Circle
  const change = (edit: (clock: Clock, now: number) => Clock) => {
    allowSound()
    setTimer({ ...timer, clock: edit(clock, Date.now()) })
  }
  const stop = () => {
    setTimer(null)
    if (!done) showToast('Timer stopped.', { label: 'Undo', run: () => setTimer(timer) })
  }

  return (
    <div className="timer">
      <div className="timer-stage">
        <div className="timer-layout" data-words={Boolean(doing || next) || numbers !== 'none'}>
          <div className="timer-picture-space">
            {done ? <Finished /> : <Picture total={clock.total} left={left} phase={phase} />}
          </div>
          <div className="timer-words">
            {doing && !done && <p className="timer-doing">{doing}</p>}
            {!done && numbers !== 'none' && (
              <p role="timer" className="timer-numbers">
                {describeLeft(left, numbers)}
              </p>
            )}
            <p role="status" className="timer-message">
              {done ? 'Time to finish' : paused ? 'Paused' : phase === 'nearly' && 'Nearly finished'}
            </p>
            {next && (
              <p className="timer-next">
                <span className="text-quiet">Next: </span>
                {next}
              </p>
            )}
          </div>
        </div>
      </div>
      <div className="flex justify-center gap-2 px-3 pt-2 pb-4">
        {!done && (
          <button autoFocus className="button flex-1 px-2! sm:max-w-44" onClick={() => change(paused ? carryOn : pause)}>
            {paused ? 'Carry on' : 'Pause'}
          </button>
        )}
        <button className="button flex-1 px-2! sm:max-w-44" onClick={() => change(addMinute)}>
          1 more minute
        </button>
        <button className="button flex-1 px-2! sm:max-w-44" onClick={stop}>
          {done ? 'New timer' : 'Stop'}
        </button>
      </div>
    </div>
  )
}

/** The time, kept fresh while the clock runs. Short timers move further each moment, so they update more often. */
function useNow(clock: Clock): number {
  const [now, setNow] = useState(() => Date.now())
  const [seen, setSeen] = useState(clock)
  if (seen !== clock) {
    // A new clock starts later than the last tick, so catch up before drawing it.
    setSeen(clock)
    setNow(clock.endsAt === null ? now : Math.max(now, clock.endsAt - clock.left))
  }
  useEffect(() => {
    if (clock.endsAt === null) return
    const { endsAt } = clock
    const tick = () => {
      const time = Date.now()
      setNow(time)
      if (time >= endsAt) clearInterval(ticking)
    }
    const ticking = setInterval(tick, clock.total <= 3 * MINUTE ? 100 : 250)
    return () => clearInterval(ticking)
  }, [clock])
  return now
}
