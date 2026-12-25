import { blocks, MINUTE, type Phase } from './clock.ts'

interface PictureProps {
  total: number
  left: number
  phase: Phase
}

const fillFor = (phase: Phase) => (phase === 'nearly' ? 'var(--color-sunshine)' : 'var(--color-wren)')

const point = (turn: number, radius: number) =>
  `${100 + radius * Math.sin(turn * 2 * Math.PI)} ${100 - radius * Math.cos(turn * 2 * Math.PI)}`

/** The empty part grows clockwise from the top, the way a clock's hand moves. */
export function Circle({ total, left, phase }: PictureProps) {
  const gone = 1 - left / total
  const minutes = total / MINUTE
  const step = minutes <= 3 ? 0.25 : minutes <= 30 ? 1 : 5
  // Counted back from the end, so the marks stay on whole minutes to go.
  const marks = Array.from({ length: Math.ceil(minutes / step) }, (_, i) => 1 - (i * step) / minutes)
  return (
    <svg viewBox="0 0 200 200" className="timer-picture" aria-hidden="true">
      <circle cx="100" cy="100" r="97" fill="white" stroke="var(--color-ink)" strokeWidth="3" />
      {gone <= 0 ? (
        <circle cx="100" cy="100" r="82" className="timer-fill" fill={fillFor(phase)} />
      ) : (
        <path
          d={`M100 100 L${point(gone, 82)} A82 82 0 ${gone < 0.5 ? 1 : 0} 1 100 18 Z`}
          className="timer-fill"
          fill={fillFor(phase)}
          stroke="var(--color-ink)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      )}
      {marks.map((turn) => (
        <path key={turn} d={`M${point(turn, 86)} L${point(turn, 93)}`} stroke="var(--color-ink)" strokeWidth="2" />
      ))}
    </svg>
  )
}

/** Laid out in rows of five, like the ten frames used in maths, so they're quick to count. */
export function Blocks({ total, left, phase }: PictureProps) {
  const all = blocks(total, left)
  const across = Math.min(all.length, 5)
  const down = Math.ceil(all.length / across)
  return (
    <svg viewBox={`-1 -1 ${across * 20 + 2} ${down * 20 + 2}`} className="timer-picture" aria-hidden="true">
      {all.map((full, i) => {
        const x = (i % across) * 20 + 1.5
        const y = Math.floor(i / across) * 20 + 1.5
        return (
          <g key={i}>
            <rect x={x} y={y} width="17" height="17" rx="1.5" fill="white" />
            <rect x={x} y={y + 17 * (1 - full)} width="17" height={17 * full} className="timer-fill" fill={fillFor(phase)} />
            <rect
              x={x}
              y={y}
              width="17"
              height="17"
              rx="1.5"
              fill="none"
              stroke={full > 0 ? 'var(--color-ink)' : 'var(--color-line)'}
              strokeWidth="1"
            />
          </g>
        )
      })}
    </svg>
  )
}

export function Finished() {
  return (
    <svg viewBox="0 0 200 200" className="timer-picture timer-finished" aria-hidden="true">
      <circle cx="100" cy="100" r="97" fill="white" stroke="var(--color-ink)" strokeWidth="3" />
      <Tick />
    </svg>
  )
}

function Tick() {
  return (
    <path
      d="M58 104 L88 134 L144 70"
      fill="none"
      stroke="var(--color-wren)"
      strokeWidth="16"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  )
}

/** For the home page. */
export function TimerPicture() {
  return <Circle total={12 * MINUTE} left={8 * MINUTE} phase="going" />
}
