import { useEffect, useRef, useState } from 'react'
import { speak, stopSpeaking, useVoice } from '../../speech/voice.ts'
import { AssetImage } from '../../storage/AssetImage.tsx'
import type { Item } from '../../storage/types.ts'
import { FullScreen } from './FullScreen.tsx'
import { finishedPages } from './pages.ts'

/** One page at a time, for reading with a student. Nothing about the reading is saved. */
export function StoryReader({ item, onClose }: { item: Item<'story'>; onClose: () => void }) {
  const pages = finishedPages(item.data)
  const [at, setAt] = useState(0)
  const voice = useVoice()
  const [speaking, setSpeaking] = useState(false)
  const turn = useRef(0)
  useEffect(() => stopSpeaking, [])

  const page = pages[Math.min(at, pages.length - 1)]
  if (!page) return null
  const last = at >= pages.length - 1
  const long = page.sentence.length > 160

  const stop = () => {
    turn.current++
    stopSpeaking()
    setSpeaking(false)
  }
  const read = () => {
    const mine = ++turn.current
    setSpeaking(true)
    // Words that were cut off can report in late, after the next ones have started.
    speak(page.sentence, () => turn.current === mine && setSpeaking(false))
  }
  const go = (to: number) => {
    stop()
    setAt(to)
  }

  return (
    <FullScreen label={item.title} onClose={onClose}>
      <div
        className="story-reader"
        data-lettering={item.data.layout.lettering}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight' && !last) go(at + 1)
          if (event.key === 'ArrowLeft' && at > 0) go(at - 1)
        }}
      >
        <div className="flex items-center justify-between gap-4">
          <p className="text-quiet">
            Page {at + 1} of {pages.length}
          </p>
          <button className="button button-small" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="story-reader-page" aria-live="polite">
          {page.image && (
            <div className="story-reader-photo">
              <AssetImage key={page.id} id={page.image} alt={page.sentence ? '' : 'Picture'} className="h-full w-full object-contain" />
            </div>
          )}
          {page.sentence && (
            <p className="story-words" data-long={long} tabIndex={long ? 0 : undefined}>
              {page.sentence}
            </p>
          )}
        </div>
        <div className="mx-auto flex w-full max-w-2xl gap-2 sm:gap-3">
          <button className="button min-h-16 flex-1 px-1.5 text-lg sm:text-xl" disabled={at === 0} onClick={() => go(at - 1)}>
            Back
          </button>
          {voice !== null && (
            <button
              className="button min-h-16 flex-[1.6] gap-2 px-1.5 text-lg sm:text-xl whitespace-nowrap"
              disabled={!voice || !page.sentence.trim()}
              onClick={speaking ? stop : read}
            >
              <SpeakerIcon />
              {speaking ? 'Stop' : 'Read aloud'}
            </button>
          )}
          <button
            autoFocus
            className="button button-main min-h-16 flex-1 px-1.5 text-lg sm:text-xl"
            onClick={() => (last ? onClose() : go(at + 1))}
          >
            {last ? 'Finish' : 'Next'}
          </button>
        </div>
        <p className="text-center text-sm text-quiet">
          This story doesn’t remember what you tap.
          {voice === null && ' This device has no English voice of its own, so it can’t read aloud. Look for “text to speech” in its settings to add one.'}
        </p>
      </div>
    </FullScreen>
  )
}

function SpeakerIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0 max-[359px]:hidden sm:size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
      <path d="M15.5 9a4.5 4.5 0 0 1 0 6M18.5 6.5a8.5 8.5 0 0 1 0 11" />
    </svg>
  )
}
