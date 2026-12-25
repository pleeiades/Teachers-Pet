/**
 * Soft bell notes, made on the device so there's no sound file to load. They start gently, fade away
 * and never repeat, because a sudden or insistent alarm can upset a student who finds endings hard.
 */
export type Chime = 'nearly' | 'done'

const NOTES: Record<Chime, number[]> = {
  nearly: [523.25],
  done: [659.25, 523.25, 392],
}
const BETWEEN_NOTES = 0.7
const RING = 2.6

let audio: AudioContext | null = null

/** Browsers only allow sound after a press, so call this from one. */
export function allowSound(): void {
  if (!('AudioContext' in globalThis)) return
  audio ??= new AudioContext()
  if (audio.state !== 'running') void audio.resume().catch(() => {})
}

/**
 * Books a chime on the audio clock, which stays on time when the teacher is in another tab.
 * Returns a function that calls it off, unless it has already started.
 */
export function bookChime(chime: Chime, delay = 0): () => void {
  if (!audio) return () => {}
  const context = audio
  const start = context.currentTime + delay / 1000 + 0.05
  const playing = NOTES[chime].flatMap((note, i) => ring(context, note, start + i * BETWEEN_NOTES))
  return () => {
    if (context.currentTime < start) playing.forEach((sound) => sound.stop())
  }
}

function ring(context: AudioContext, note: number, at: number): OscillatorNode[] {
  // A quieter octave above gives it the edge that carries across a room.
  return [
    { pitch: note, loudness: 0.4 },
    { pitch: note * 2, loudness: 0.08 },
  ].map(({ pitch, loudness }) => {
    const sound = context.createOscillator()
    const volume = context.createGain()
    sound.frequency.value = pitch
    volume.gain.setValueAtTime(0, at)
    volume.gain.linearRampToValueAtTime(loudness, at + 0.06)
    volume.gain.exponentialRampToValueAtTime(0.0001, at + RING)
    sound.connect(volume).connect(context.destination)
    sound.start(at)
    sound.stop(at + RING)
    return sound
  })
}
