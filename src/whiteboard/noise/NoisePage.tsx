import { useEffect, useRef, useState } from 'react'
import { getSetting, setSetting } from '../../storage/db.ts'
import { useStayAwake } from '../useStayAwake.ts'
import { WhiteboardFrame } from '../WhiteboardFrame.tsx'
import { Creek, type CreekHandle } from './Creek.tsx'
import { STARTING_SETTINGS, type Mood, type NoiseSettings } from './level.ts'
import { MeterPanel } from './MeterPanel.tsx'
import { StartCard } from './StartCard.tsx'
import { useNoise } from './useNoise.ts'

const WORDS: Record<Mood, { title: string; detail: string }> = {
  calm: { title: 'Just right', detail: 'The platypus feels safe to swim.' },
  close: { title: 'Getting louder', detail: 'The platypus is listening.' },
  loud: { title: 'Too loud', detail: 'The platypus will come back when it’s quieter.' },
}

export function NoisePage() {
  const [settings, change] = useNoiseSettings()
  const creek = useRef<CreekHandle>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const { phase, problem, view, start, stop } = useNoise(settings, (level, seconds) => {
    creek.current?.draw(level, seconds)
    if (bar.current) bar.current.style.transform = `scaleX(${level.toFixed(3)})`
  })
  const listening = phase === 'listening'
  useStayAwake(listening)
  const words = WORDS[view.mood]

  return (
    // Safari can hide its microphone question behind a page that fills the screen, so that comes after starting.
    <WhiteboardFrame title="Noise meter" canFill={listening}>
      <div className="flex h-full flex-col">
        <div className="relative min-h-72 flex-1 overflow-hidden">
          <Creek ref={creek} mood={listening ? view.mood : 'calm'} lilies={listening ? view.lilies : 0} />
          {listening ? (
            <div className="relative p-4 text-center md:p-6">
              <p className="text-4xl font-bold md:text-6xl">{view.silent ? 'No sound is coming through' : words.title}</p>
              <p className="mt-1 text-lg md:text-2xl">
                {view.silent ? 'Check that the microphone isn’t muted.' : words.detail}
              </p>
            </div>
          ) : (
            <StartCard
              settings={settings}
              asking={phase === 'asking'}
              problem={problem}
              onChange={change}
              onStart={start}
            />
          )}
        </div>
        {listening && (
          <>
            <MeterPanel mood={view.mood} settings={settings} bar={bar} onChange={change} onStop={stop} />
            <p className="bg-paper px-4 pb-2 text-center text-sm text-quiet">
              The microphone is on. It only measures loudness, and nothing is recorded, saved or sent.
              {view.lilies > 0 && ` Quiet minutes: ${view.lilies}.`}
            </p>
          </>
        )}
      </div>
    </WhiteboardFrame>
  )
}

/** Remembers the teacher's two choices on this device. What the microphone hears is never kept. */
function useNoiseSettings() {
  const [settings, setSettings] = useState(STARTING_SETTINGS)
  useEffect(() => {
    getSetting('noise').then(
      (saved) => saved && setSettings(saved),
      () => {},
    )
  }, [])
  const change = (next: NoiseSettings) => {
    setSettings(next)
    setSetting('noise', next).catch(() => {})
  }
  return [settings, change] as const
}
