import { useSyncExternalStore } from 'react'

/**
 * Reads words aloud with a voice stored on this device. Voices that work by
 * sending the text to a company are never used, because a word can be a child's name.
 */

/** Undefined while the device is still listing its voices, and null when none is suitable. */
type Voice = SpeechSynthesisVoice | null | undefined

/** Australian first, then the accents closest to it. */
const ACCENTS = ['en-AU', 'en-NZ', 'en-GB', 'en-IE']

export function chooseVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const rank = ({ lang, default: isDefault }: SpeechSynthesisVoice) => {
    // Some Android devices write en_AU.
    const accent = ACCENTS.indexOf(lang.replace('_', '-'))
    return (accent === -1 ? ACCENTS.length : accent) * 2 + (isDefault ? 0 : 1)
  }
  const suitable = voices.filter((voice) => voice.localService && /^en\b|^en_/i.test(voice.lang))
  return suitable.sort((a, b) => rank(a) - rank(b))[0] ?? null
}

const synth = globalThis.speechSynthesis as SpeechSynthesis | undefined
let voice: Voice = synth ? undefined : null
const listeners = new Set<() => void>()

function refresh(settled: boolean) {
  const voices = synth?.getVoices() ?? []
  // Most browsers answer with an empty list at first, then announce the real one.
  if (voices.length === 0 && !settled) return
  voice = chooseVoice(voices)
  listeners.forEach((listener) => listener())
}

if (synth) {
  refresh(false)
  synth.addEventListener?.('voiceschanged', () => refresh(true))
  setTimeout(() => voice === undefined && refresh(true), 2_000)
}

export function useVoice(): Voice {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => voice,
  )
}

/** Kept here because some browsers drop an utterance nothing refers to, and stop mid-word. */
let speaking: SpeechSynthesisUtterance | null = null

/** Says the words, cutting off anything still being said. `onDone` runs once, however it ends. */
export function speak(words: string, onDone?: () => void): void {
  if (!synth || !voice || !words.trim()) {
    onDone?.()
    return
  }
  synth.cancel()
  const utterance = new SpeechSynthesisUtterance(words)
  utterance.voice = voice
  utterance.lang = voice.lang
  // A little slower than talking, so single words are clear.
  utterance.rate = 0.85
  utterance.onend = utterance.onerror = () => {
    if (speaking === utterance) speaking = null
    onDone?.()
  }
  speaking = utterance
  synth.speak(utterance)
}

export function stopSpeaking(): void {
  speaking = null
  synth?.cancel()
}
