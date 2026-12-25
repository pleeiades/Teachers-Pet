import { useId, useState, type Ref } from 'react'
import { Choice } from '../../app/Choice.tsx'
import { BOOST_RANGE, LIMITS, VOICES, type Mood, type NoiseSettings } from './level.ts'

const COLOURS: Record<Mood, string> = {
  calm: 'var(--color-gumleaf)',
  close: 'var(--color-sunshine)',
  loud: 'var(--color-tangerine)',
}

/** The bar, the limit on it, and the teacher's controls. */
export function MeterPanel({
  mood,
  settings,
  bar,
  onChange,
  onStop,
}: {
  mood: Mood
  settings: NoiseSettings
  /** The filled part, moved on every frame without React. */
  bar: Ref<HTMLSpanElement>
  onChange: (settings: NoiseSettings) => void
  onStop: () => void
}) {
  const [adjusting, setAdjusting] = useState(false)
  const controls = useId()
  const limit = `${LIMITS[settings.voice] * 100}%`
  return (
    <div className="border-t border-line bg-paper px-4 py-3 md:px-6 md:py-4">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="min-w-64 flex-1" aria-hidden="true">
          <div className="relative h-7 text-base font-semibold md:text-lg">
            <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: limit }}>
              {VOICES[settings.voice]}
            </span>
          </div>
          <div className="relative h-9 rounded-md border-2 border-ink bg-room">
            <span className="absolute inset-0 overflow-hidden rounded-[4px]">
              <span
                ref={bar}
                data-testid="noise-bar"
                className="absolute inset-0 origin-left"
                style={{ background: COLOURS[mood], transform: 'scaleX(0)' }}
              />
            </span>
            <span className="absolute -inset-y-2 w-1.5 -translate-x-1/2 rounded-sm bg-ink" style={{ left: limit }} />
          </div>
        </div>
        <div className="flex gap-2">
          <button
            className="button"
            aria-expanded={adjusting}
            aria-controls={controls}
            onClick={() => setAdjusting(!adjusting)}
          >
            Adjust
          </button>
          <button className="button button-main" onClick={onStop}>
            Stop
          </button>
        </div>
      </div>
      <div id={controls} hidden={!adjusting} className="mt-4">
        <div className="grid gap-x-10 gap-y-4 md:grid-cols-2">
          <VoiceChoice settings={settings} onChange={onChange} />
          <label className="block">
            <span className="font-semibold">Microphone sensitivity</span>
            <input
              type="range"
              className="block h-11 w-full accent-ink"
              min={-BOOST_RANGE}
              max={BOOST_RANGE}
              step={2}
              value={settings.boost}
              aria-valuetext={describeBoost(settings.boost)}
              onChange={(event) => onChange({ ...settings, boost: Number(event.target.value) })}
            />
            <span className="block text-sm text-quiet">
              Move it until an acceptable amount of noise sits just below the black line.
            </span>
          </label>
        </div>
      </div>
    </div>
  )
}

const describeBoost = (boost: number) =>
  boost === 0 ? 'Normal' : `${Math.abs(boost)} ${boost > 0 ? 'more' : 'less'} sensitive than normal`

export function VoiceChoice({
  settings,
  onChange,
}: {
  settings: NoiseSettings
  onChange: (settings: NoiseSettings) => void
}) {
  return (
    <Choice
      label="How loud can voices be?"
      value={settings.voice}
      options={VOICES}
      onChange={(voice) => onChange({ ...settings, voice })}
    />
  )
}
