import { useCallback, useEffect, useRef, useState } from 'react'
import { barPosition, LIMITS, lilies, newMeter, nextMeter, type Mood, type NoiseSettings } from './level.ts'
import { openMicrophone, problemFrom, type Microphone, type MicrophoneProblem } from './microphone.ts'

type Phase = 'off' | 'asking' | 'listening'

export interface NoiseView {
  mood: Mood
  lilies: number
  /** Listening, but nothing is coming through. */
  silent: boolean
}
const CALM: NoiseView = { mood: 'calm', lilies: 0, silent: false }

const MUTED_AFTER = 4

/**
 * Runs the microphone and the meter. `onFrame` gets the level for every frame, to draw
 * without React. The microphone is let go when the page is hidden, closed or stopped.
 */
export function useNoise(settings: NoiseSettings, onFrame: (level: number, seconds: number) => void) {
  const [phase, setPhase] = useState<Phase>('off')
  const [problem, setProblem] = useState<MicrophoneProblem | null>(null)
  const [view, setView] = useState(CALM)
  const microphone = useRef<Microphone | null>(null)
  const meter = useRef(newMeter())
  /** Goes up with each start and stop, so an answer to an old request is ignored. */
  const turn = useRef(0)
  const latest = useRef({ settings, onFrame })
  useEffect(() => {
    latest.current = { settings, onFrame }
  })

  const letGo = useCallback(() => {
    turn.current++
    microphone.current?.close()
    microphone.current = null
  }, [])

  const listen = useCallback(async () => {
    letGo()
    const mine = turn.current
    setProblem(null)
    setPhase('asking')
    try {
      const opened = await openMicrophone(() => {
        letGo()
        setProblem('missing')
        setPhase('off')
      })
      if (mine !== turn.current) return opened.close()
      microphone.current = opened
      setPhase('listening')
    } catch (error) {
      if (mine !== turn.current) return
      setProblem(problemFrom(error))
      setPhase('off')
    }
  }, [letGo])

  const start = () => {
    meter.current = newMeter()
    setView(CALM)
    void listen()
  }
  const stop = () => {
    letGo()
    setPhase('off')
  }

  useEffect(() => letGo, [letGo])

  // This also covers a page hidden before the teacher has answered the browser's question.
  const on = phase !== 'off'
  useEffect(() => {
    if (!on) return
    const onVisibility = () => {
      // Nobody can see the meter, so there's no reason to listen.
      if (document.visibilityState === 'hidden') letGo()
      else void listen()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [on, letGo, listen])

  useEffect(() => {
    if (phase !== 'listening') return
    let last = performance.now()
    let nothingFor = 0
    let frame = requestAnimationFrame(function draw(now) {
      frame = requestAnimationFrame(draw)
      const seconds = Math.min(0.25, Math.max(0, (now - last) / 1000))
      last = now
      const { settings, onFrame } = latest.current
      const decibels = microphone.current?.read() ?? null
      nothingFor = decibels === null ? nothingFor + seconds : 0
      const silent = nothingFor > MUTED_AFTER
      if (decibels !== null)
        meter.current = nextMeter(meter.current, barPosition(decibels, settings.boost), LIMITS[settings.voice], seconds)
      onFrame(meter.current.level, seconds)
      const next: NoiseView = { mood: meter.current.mood, lilies: lilies(meter.current), silent }
      setView((view) =>
        view.mood === next.mood && view.lilies === next.lilies && view.silent === next.silent ? view : next,
      )
    })
    return () => cancelAnimationFrame(frame)
  }, [phase])

  return { phase, problem, view, start, stop }
}
