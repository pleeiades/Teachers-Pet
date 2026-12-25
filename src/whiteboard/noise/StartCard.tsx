import type { NoiseSettings } from './level.ts'
import { VoiceChoice } from './MeterPanel.tsx'
import type { MicrophoneProblem } from './microphone.ts'

const PROBLEMS: Record<MicrophoneProblem, string> = {
  refused:
    'This device didn’t allow the microphone. Select the icon beside the web address, allow the microphone, then start again. On a school device, your IT support may need to allow it.',
  missing: 'No microphone was found. Plug one in or turn it on, then start again.',
  busy: 'The microphone couldn’t be started. Close any video call or other app that’s using it, then start again.',
}

export function StartCard({
  settings,
  asking,
  problem,
  onChange,
  onStart,
}: {
  settings: NoiseSettings
  asking: boolean
  problem: MicrophoneProblem | null
  onChange: (settings: NoiseSettings) => void
  onStart: () => void
}) {
  return (
    <div className="absolute inset-0 grid place-items-center overflow-auto p-4">
      <div className="w-full max-w-lg rounded-xl bg-paper p-5 shadow-lg md:p-7">
        <h2 className="text-2xl font-bold">Keep it calm for the platypus</h2>
        <p className="mt-2">
          A platypus is shy. It swims up when the room is calm and dives when it’s too loud. A water lily opens for
          each quiet minute.
        </p>
        <div className="mt-5">
          <VoiceChoice settings={settings} onChange={onChange} />
        </div>
        <button className="button button-main mt-5 w-full" disabled={asking} onClick={onStart}>
          {asking ? 'Waiting for the microphone' : 'Start listening'}
        </button>
        <p role="alert" className="font-semibold text-alert">
          {problem && <span className="mt-3 block">{PROBLEMS[problem]}</span>}
        </p>
        <p className="mt-4 text-sm text-quiet">
          The microphone only measures how loud the whole room is. Sound is never recorded, saved or sent, and it
          can’t tell who is talking. It turns off when you stop or leave this page.
        </p>
      </div>
    </div>
  )
}
