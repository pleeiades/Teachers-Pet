import { useState } from 'react'
import { Choice } from '../../app/Choice.tsx'
import { setSetting } from '../../storage/db.ts'
import { allowSound, bookChime } from './chime.ts'
import { describeBlock, LONGEST, MINUTE, startClock } from './clock.ts'
import { LOOKS } from './looks.ts'
import { setTimer, type TimerChoices } from './running.ts'

const QUICK = [1, 2, 5, 10, 15, 20, 30, 45]
const minutesText = (minutes: number) => `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`

export function TimerSetup({ first }: { first: TimerChoices }) {
  const [choices, setChoices] = useState(first)
  const [now, setNow] = useState('')
  const [next, setNext] = useState('')
  const { minutes, picture, numbers, sound } = choices
  const total = minutes * MINUTE
  const { Picture } = LOOKS[picture]

  const change = (part: Partial<TimerChoices>) => setChoices({ ...choices, ...part })
  const start = () => {
    allowSound()
    // Not being remembered next time is no reason to interrupt the lesson.
    setSetting('timer', choices).catch(console.error)
    setTimer({ ...choices, now: now.trim(), next: next.trim(), clock: startClock(minutes, Date.now()) })
  }

  return (
    <form
      className="mx-auto grid max-w-5xl gap-x-14 gap-y-8 px-4 py-6 md:px-8 lg:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault()
        start()
      }}
    >
      <div>
        <fieldset>
          <legend className="text-xl font-bold">How long?</legend>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {QUICK.map((quick) => (
              <label key={quick} className="choice min-h-14! font-student text-2xl font-bold">
                <input
                  type="radio"
                  name="minutes"
                  className="sr-only"
                  aria-label={minutesText(quick)}
                  checked={quick === minutes}
                  onChange={() => change({ minutes: quick })}
                />
                {quick}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            className="button w-14 text-2xl"
            aria-label="1 minute less"
            disabled={minutes <= 1}
            onClick={() => change({ minutes: minutes - 1 })}
          >
            −
          </button>
          <p role="status" className="flex-1 text-center font-student text-xl font-bold">
            {minutesText(minutes)}
          </p>
          <button
            type="button"
            className="button w-14 text-2xl"
            aria-label="1 minute more"
            disabled={minutes >= LONGEST}
            onClick={() => change({ minutes: minutes + 1 })}
          >
            +
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Label text="Doing now" example="Writing" value={now} onChange={setNow} />
          <Label text="What’s next" example="Lunch" value={next} onChange={setNext} />
        </div>
        <p className="mt-2 text-sm text-quiet">
          You can leave these empty. Knowing what’s next can make stopping easier.
        </p>
        <button className="button button-main mt-6 min-h-16 w-full font-student text-xl">Start {minutesText(minutes)}</button>
      </div>

      <div className="grid content-start gap-5">
        <div className="h-48">
          <Picture total={total} left={total} phase="going" />
        </div>
        <p className="-mt-2 min-h-6 text-center text-sm text-quiet">{picture === 'blocks' && describeBlock(total)}</p>
        <Choice
          label="Picture"
          value={picture}
          options={{ circle: 'Circle', blocks: 'Blocks', echidna: 'Echidna', sunset: 'Sunset' }}
          onChange={(value) => change({ picture: value })}
        />
        <Choice
          label="Time left in numbers"
          value={numbers}
          options={{ minutes: 'Minutes', seconds: 'Minutes and seconds', none: 'Hide' }}
          onChange={(value) => change({ numbers: value })}
        />
        <div>
          <Choice
            label="Sound"
            value={sound}
            options={{ chime: 'Soft chimes', none: 'No sound' }}
            onChange={(value) => change({ sound: value })}
          />
          {sound === 'chime' && (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              <button
                type="button"
                className="button button-small"
                onClick={() => {
                  allowSound()
                  bookChime('done')
                }}
              >
                Hear the end chime
              </button>
              <p className="min-w-52 flex-1 text-sm text-quiet">
                One note when it’s nearly finished, three at the end. Check the device isn’t on silent.
              </p>
            </div>
          )}
        </div>
      </div>
    </form>
  )
}

function Label({
  text,
  example,
  value,
  onChange,
}: {
  text: string
  example: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="block">
      <span className="font-semibold">{text}</span>
      <input
        className="field mt-1"
        maxLength={40}
        autoComplete="off"
        placeholder={`Such as ${example}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}
