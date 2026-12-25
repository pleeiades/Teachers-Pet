import { loudness } from './level.ts'

/**
 * The only file that may open the microphone, which a lint rule checks. Sound
 * stays inside this file: all that leaves it is how loud the room is right now.
 * Each reading overwrites the one before, and nothing is recorded, saved or sent.
 */
export interface Microphone {
  /** Decibels, or null when nothing at all is coming through. */
  read: () => number | null
  /** Lets go of the microphone, so the browser's own "in use" sign goes out. */
  close: () => void
}

export type MicrophoneProblem = 'refused' | 'missing' | 'busy'

export async function openMicrophone(onLost: () => void): Promise<Microphone> {
  const stream = await navigator.mediaDevices.getUserMedia({
    // Browsers normally even out loud and quiet for calls, which would hide the very thing being measured.
    audio: { autoGainControl: false, noiseSuppression: false, echoCancellation: false },
  })
  const context = new AudioContext()
  const analyser = context.createAnalyser()
  analyser.fftSize = 2048
  // It isn't connected to the speakers, so the class never hears itself.
  context.createMediaStreamSource(stream).connect(analyser)
  if (context.state === 'suspended') void context.resume().catch(() => {})
  const tracks = stream.getTracks()
  tracks.forEach((track) => track.addEventListener('ended', onLost))

  const samples = new Float32Array(analyser.fftSize)
  return {
    read: () => {
      if (context.state !== 'running') return null
      analyser.getFloatTimeDomainData(samples)
      const decibels = loudness(samples)
      // Even a silent room makes some noise. Exactly none means the microphone is muted.
      return Number.isFinite(decibels) ? decibels : null
    },
    close: () => {
      tracks.forEach((track) => {
        track.removeEventListener('ended', onLost)
        track.stop()
      })
      samples.fill(0)
      void context.close().catch(() => {})
    },
  }
}

export function problemFrom(error: unknown): MicrophoneProblem {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'refused'
  // Also reached when the browser has no microphone support at all.
  if (name === 'NotFoundError' || !navigator.mediaDevices) return 'missing'
  return 'busy'
}
