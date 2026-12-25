import { minuteMarks, type Phase } from './clock.ts'
import type { PictureProps } from './Pictures.tsx'

const SKY: Record<Phase, string> = { going: '#8fcbe6', nearly: '#f6a767', done: '#23335c' }
const FAR: Record<Phase, string> = { going: '#a9c592', nearly: '#a58c62', done: '#33466b' }
const NEAR: Record<Phase, string> = { going: '#6f9a52', nearly: '#6d6c3c', done: '#1c2a49' }
const STARS = [[60, 60], [118, 104], [160, 42], [250, 52], [300, 100], [34, 130], [392, 150], [338, 34], [90, 26], [404, 66]] as const

/** The sun's path is wider than it's high. It stops half behind the hills, so the last minutes can still be seen. */
const FROM = Math.PI * 0.93
const TO = Math.PI * 0.055
const sunAt = (gone: number) => {
  const angle = FROM + (TO - FROM) * gone
  return { x: 220 + 180 * Math.cos(angle), y: 252 - 208 * Math.sin(angle) }
}
const END = sunAt(1)

/** The sun crosses the sky and sets when time is up. The white line is the time left, with a dot for each minute. */
export function Sunset({ total, left, phase }: PictureProps) {
  const gone = 1 - left / total
  const sun = sunAt(gone)
  const done = phase === 'done'
  return (
    <svg viewBox="0 0 440 320" className="timer-picture" aria-hidden="true">
      <clipPath id="sunset-window">
        <rect x="2" y="2" width="436" height="316" rx="14" />
      </clipPath>
      <g clipPath="url(#sunset-window)">
        <rect width="440" height="320" className="timer-fill" fill={SKY[phase]} />
        {done ? (
          <g className="timer-finished">
            {STARS.map(([x, y], i) => (
              <circle key={x} cx={x} cy={y} r={i % 3 ? 2.5 : 4} fill="#fdf0cf" />
            ))}
            <path d="M372 88A30 30 0 1 1 340 46A24 24 0 0 0 372 88Z" fill="#fdf0cf" />
          </g>
        ) : (
          <>
            <path
              d={`M${sun.x} ${sun.y}A180 208 0 0 1 ${END.x} ${END.y}`}
              fill="none"
              stroke="white"
              strokeWidth="9"
            />
            {minuteMarks(total)
              .filter((mark) => mark > gone && mark < 1)
              .map((mark) => {
                const { x, y } = sunAt(mark)
                return <circle key={mark} cx={x} cy={y} r="4" fill="var(--color-ink)" />
              })}
            <circle cx={sun.x} cy={sun.y} r="27" fill="#ffd75e" stroke="#e4631b" strokeWidth="4" />
          </>
        )}
        <path d="M0 226Q90 186 190 218T360 212T440 204V320H0Z" className="timer-fill" fill={FAR[phase]} />
        <path d="M0 262Q120 228 240 256T440 246V320H0Z" className="timer-fill" fill={NEAR[phase]} />
        <Gum />
        <g transform="translate(214 196)">
          <Koala asleep={done} />
        </g>
      </g>
      <rect x="2" y="2" width="436" height="316" rx="14" fill="none" stroke="var(--color-ink)" strokeWidth="4" />
    </svg>
  )
}

function Gum() {
  return (
    <>
      <path d="M232 292Q236 220 230 176Q226 150 204 134M231 190Q238 160 262 146M233 292Q240 220 236 180" fill="none" stroke="#d9c7ae" strokeWidth="15" strokeLinecap="round" />
      <g fill="#3f7a4c">
        <ellipse cx="192" cy="128" rx="36" ry="20" />
        <ellipse cx="270" cy="134" rx="36" ry="19" />
        <ellipse cx="232" cy="112" rx="38" ry="21" />
      </g>
    </>
  )
}

/** Holding the trunk, so it's seen from the side of the tree. */
function Koala({ asleep }: { asleep: boolean }) {
  return (
    <g strokeLinecap="round">
      <ellipse cx="-2" cy="26" rx="19" ry="24" fill="#8b929c" />
      <path d="M4 16L24 12M4 40L24 40" stroke="#747b86" strokeWidth="9" />
      <circle cx="-22" cy="-13" r="11" fill="#747b86" />
      <circle cx="18" cy="-13" r="11" fill="#747b86" />
      <circle cx="-22" cy="-13" r="6" fill="#e9dfe0" />
      <circle cx="18" cy="-13" r="6" fill="#e9dfe0" />
      <ellipse cx="-2" cy="-3" rx="22" ry="19" fill="#9ca3ad" />
      <ellipse cx="-2" cy="1" rx="5" ry="8" fill="#2a2f3a" />
      {asleep ? (
        <path d="M-15 -5q3.5 4 7 0M4 -5q3.5 4 7 0" fill="none" stroke="#17263a" strokeWidth="2.5" />
      ) : (
        <g fill="#17263a">
          <circle cx="-11" cy="-6" r="3" />
          <circle cx="7" cy="-6" r="3" />
        </g>
      )}
    </g>
  )
}
