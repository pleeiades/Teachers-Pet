import { useImperativeHandle, useRef, type Ref } from 'react'
import type { Mood } from './level.ts'
import { Platypus } from './Platypus.tsx'

export interface CreekHandle {
  /** Moves the water. Louder rooms make choppier water, but only gently: noise shouldn't be a show. */
  draw: (level: number, seconds: number) => void
}

function wave(y: number, height: number, length: number, shift: number): string {
  let path = `M-20 900V${y}`
  for (let x = -20; x <= 1620; x += 20)
    path += `L${x} ${(y + Math.sin((x + shift) / length) * height + Math.sin((x - shift) / (length * 0.37)) * height * 0.35).toFixed(1)}`
  return `${path}V900Z`
}

const WAVES = [
  { y: 520, length: 95, speed: 22, colour: '#5fa9b1' },
  { y: 585, length: 120, speed: -30, colour: '#2b8996' },
  { y: 720, length: 150, speed: 38, colour: '#0b7685' },
]
const still = (index: number) => wave(WAVES[index]!.y, 3, WAVES[index]!.length, index * 200)

/** Closest to the middle first, because a phone only shows the middle of the picture. */
const LILIES = [
  [625, 690], [985, 700], [800, 775], [560, 800], [1050, 805], [690, 850], [910, 850], [380, 730], [1230, 740], [250, 830],
] as const

const HEIGHTS: Record<Mood, number> = { calm: 0, close: 38, loud: 230 }

/** A platypus is shy. It floats when the room is calm, listens when it's louder, and dives when it's too loud. */
export function Creek({ mood, lilies, ref }: { mood: Mood; lilies: number; ref?: Ref<CreekHandle> }) {
  const waves = useRef<(SVGPathElement | null)[]>([])
  const clock = useRef(0)
  useImperativeHandle(ref, () => ({
    draw: (level, seconds) => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      clock.current += seconds
      WAVES.forEach(({ y, length, speed }, index) =>
        waves.current[index]?.setAttribute('d', wave(y, 3 + level * 9, length, clock.current * speed + index * 200)),
      )
    },
  }))
  const water = (index: number) => (
    <path ref={(path) => void (waves.current[index] = path)} d={still(index)} fill={WAVES[index]!.colour} />
  )
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="absolute inset-0 size-full">
      <rect width="1600" height="900" fill="#fdf0cf" />
      <circle cx="1090" cy="400" r="88" fill="#f8cf66" />
      <path d="M0 440Q300 330 620 420T1180 400T1600 380V560H0Z" fill="#b9cda6" />
      <path d="M0 500Q260 430 560 485T1100 480T1600 450V580H0Z" fill="#7fa564" />
      {water(0)}
      <g className="creek-platypus" style={{ transform: `translateY(${HEIGHTS[mood]}px)` }}>
        <Platypus />
      </g>
      {water(1)}
      <g className="creek-bubbles" fill="none" stroke="#fff" strokeWidth="4" opacity={mood === 'loud' ? 0.85 : 0}>
        <circle cx="770" cy="632" r="11" />
        <circle cx="805" cy="612" r="7" />
        <circle cx="828" cy="640" r="15" />
      </g>
      {water(2)}
      {LILIES.slice(0, lilies).map(([x, y]) => (
        <g key={`${x} ${y}`} transform={`translate(${x} ${y})`}>
          <Lily />
        </g>
      ))}
      <Reeds x={90} />
      <Reeds x={1450} />
    </svg>
  )
}

function Lily() {
  return (
    <g className="creek-lily">
      <path d="M0 6L58 -6A62 20 0 1 1 40 -14Z" fill="#8dbb5d" />
      <path d="M-26 -10Q-30 -34 -10 -8Q-14 -44 0 -48Q14 -44 10 -8Q30 -34 26 -10Q12 4 0 4T-26 -10Z" fill="#fff" />
      <path d="M-10 -6Q-8 -26 0 -28Q8 -26 10 -6Q0 2 -10 -6Z" fill="#f3b61f" />
    </g>
  )
}

function Reeds({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`} fill="none" strokeLinecap="round">
      <path d="M0 900Q10 640 -40 470M40 900Q40 650 60 420M85 900Q80 700 130 520" stroke="#3f6b2c" strokeWidth="12" />
      <path d="M59 470L62 400M-32 510L-46 450" stroke="#74502f" strokeWidth="24" />
    </g>
  )
}
