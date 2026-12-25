import { useEffect, useMemo, useState } from 'react'
import { saveRecording } from '../../library/download.ts'
import { recordingName, spokenAs, waysToSay } from '../../speech/recordings.ts'
import { useRecordings } from '../../speech/useRecordings.ts'
import { speak } from '../../speech/voice.ts'

interface Props {
  word: string
  /** The square's recording now. */
  sound: string | null
  onPick: (sound: string) => void
}

/** For a word like "tear", lets the teacher choose how it's said. Shows nothing for other words. */
export function SayItAs({ word, sound, onPick }: Props) {
  const ways = waysToSay(word)
  const [sounds, setSounds] = useState<string[]>([])
  const recordings = useRecordings(sounds)
  const key = spokenAs(word)

  useEffect(() => {
    let gone = false
    const both = waysToSay(key)
    if (both) {
      Promise.all(both.map(async (way) => saveRecording(await recordingName(key, way)))).then(
        (saved) => !gone && setSounds(saved),
        // Without internet the word can still be heard, so there's nothing to tell the teacher.
        console.warn,
      )
    }
    return () => {
      gone = true
      setSounds([])
    }
  }, [key])

  const options = useMemo(() => (ways && sounds.length === ways.length ? ways.map((way, i) => ({ way, id: sounds[i]! })) : []), [ways, sounds])
  if (options.length === 0) return null
  return (
    <div role="group" aria-label="How to say it" className="mt-3">
      <p className="text-sm text-quiet">This word can be said two ways. Press the one you mean.</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map(({ way, id }) => (
          <button
            key={way.id}
            type="button"
            aria-pressed={id === sound}
            className="button button-small aria-pressed:border-kingfisher aria-pressed:ring-2 aria-pressed:ring-kingfisher"
            onClick={() => {
              onPick(id)
              speak(word, undefined, recordings.get(id))
            }}
          >
            {way.hint}
          </button>
        ))}
      </div>
    </div>
  )
}
