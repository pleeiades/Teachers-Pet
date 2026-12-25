import { minuteMarks } from './clock.ts'
import type { PictureProps } from './Pictures.tsx'
import { spotOnTrail, TRAIL } from './trail.ts'

const TUFTS = [
  [120, 122], [250, 118], [330, 124], [90, 206], [200, 204], [300, 208], [130, 296], [250, 300], [215, 30], [385, 40],
] as const

/** An echidna walks home. The bright trail is the time left, with a pebble for each minute. */
export function Echidna({ total, left, phase }: PictureProps) {
  const gone = 1 - left / total
  const at = spotOnTrail(gone)
  const done = phase === 'done'
  return (
    <svg viewBox="0 0 440 320" className="timer-picture" aria-hidden="true">
      <rect x="2" y="2" width="436" height="316" rx="14" fill="#cfdfb4" stroke="var(--color-ink)" strokeWidth="4" />
      {TUFTS.map(([x, y]) => (
        <path
          key={x}
          d={`M${x} ${y}q-2 -9 -8 -13M${x} ${y}v-17M${x} ${y}q2 -9 8 -13`}
          fill="none"
          stroke="#5b8c3e"
          strokeWidth="3"
          strokeLinecap="round"
        />
      ))}
      <path d="M296 262Q300 178 366 176Q432 178 436 262Z" fill="#a9784a" />
      <path d="M322 262Q324 200 366 199Q408 200 410 262Z" fill="#3b2a20" />
      <g fill="none" strokeLinecap="round">
        <path d={TRAIL} stroke="#f3ead0" strokeWidth="20" />
        {!done && (
          <>
            <path d={TRAIL} pathLength="1" strokeDasharray="1 2" strokeDashoffset={-gone} stroke="var(--color-ink)" strokeWidth="16" />
            <path
              d={TRAIL}
              pathLength="1"
              strokeDasharray="1 2"
              strokeDashoffset={-gone}
              className="timer-line"
              stroke={phase === 'nearly' ? 'var(--color-sunshine)' : 'var(--color-tangerine)'}
              strokeWidth="11"
            />
          </>
        )}
      </g>
      {minuteMarks(total)
        .filter((mark) => mark > gone && mark < 1)
        .map((mark) => {
          const { x, y } = spotOnTrail(mark)
          return <circle key={mark} cx={x} cy={y} r="4" fill="white" stroke="var(--color-ink)" strokeWidth="1.5" />
        })}
      <g transform={`translate(${at.x + (done ? 12 : 0)} ${at.y + 7}) scale(${at.facing === 'left' ? -1 : 1} 1)`}>
        <Animal asleep={done} />
      </g>
    </svg>
  )
}

const spike = (i: number, reach: number) => {
  const angle = Math.PI * (1.06 - i * 0.0475)
  return `${(-6 + Math.cos(angle) * reach).toFixed(1)} ${(-9 - Math.sin(angle) * reach * 0.95).toFixed(1)}`
}
const SPINES = `M${Array.from({ length: 19 }, (_, i) => spike(i, i % 2 ? 36 : 25)).join('L')}L18 -3H-32Z`
const TIPS = Array.from({ length: 9 }, (_, i) => `M${spike(i * 2 + 1, 27)}L${spike(i * 2 + 1, 35)}`).join('')

/** Drawn facing right, with its feet at 0, 0. */
function Animal({ asleep }: { asleep: boolean }) {
  return (
    <g strokeLinecap="round">
      <path d="M-22 -3v3M-8 -3v3M10 -3v3" stroke="#3b2a20" strokeWidth="8" />
      <path d="M34 -7L47 -3" stroke="#3b2a20" strokeWidth="6" />
      <ellipse cx="24" cy="-11" rx="14" ry="10" fill="#d3a676" />
      <path d={SPINES} fill="#6d4c35" stroke="#3b2a20" strokeWidth="1.5" strokeLinejoin="round" />
      <path d={TIPS} stroke="#f6dfb0" strokeWidth="2.5" />
      {asleep ? (
        <path d="M23 -12q4 4 8 0" fill="none" stroke="#17263a" strokeWidth="2.5" />
      ) : (
        <circle cx="27" cy="-13" r="3" fill="#17263a" />
      )}
    </g>
  )
}
