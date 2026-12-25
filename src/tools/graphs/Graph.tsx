import { byDate, type Score, type ScoreList } from './records.ts'
import { shortDay, type Day } from './days.ts'
import { dateTicks, scoreScale, shorten, stackLabels, textWidth, time } from './layout.ts'
import {
  AIMLINE_STROKE,
  BENCHMARK,
  BenchmarkMark,
  CHANGE_STROKE,
  GRID,
  INK,
  KeyMark,
  ProgressMark,
  QUIET,
  type MarkName,
} from './marks.tsx'
import type { GraphData } from './model.ts'

const TEXT = 13
const ROW = 18

export interface PlacedScore {
  list: ScoreList
  score: Score
  x: number
  y: number
}

export const hasAnything = (data: GraphData) =>
  data.benchmarks.length + data.progressPoints.length + data.phaseLines.length > 0 || data.goalLine !== null

/** Everything's position at one size. The screen and the PDF use different sizes. */
export function arrange(data: GraphData, width: number, height: number) {
  const scale = scoreScale(data, height < 320 ? 4 : 6)
  const { goalLine } = data
  const left = 34 + Math.max(...scale.ticks.map((tick) => textWidth(String(tick), TEXT)))
  const right = width - 14

  const key = arrangeKey(data, left, right)
  const scoreDates = [...data.benchmarks, ...data.progressPoints].map((point) => point.date)
  const goalDates = goalLine ? [goalLine.startDate, goalLine.endDate] : []
  const times = [...scoreDates, ...goalDates, ...data.phaseLines.map((line) => line.date)].map(time)
  const first = Math.min(...times)
  const span = Math.max(...times) - first
  const inset = 14 // Keeps the first and last marks off the edges.
  const x = (date: Day) =>
    span === 0
      ? (left + right) / 2
      : left + inset + ((time(date) - first) / span) * (right - left - inset * 2)

  const changes = stackLabels(
    data.phaseLines.map((line) => ({ id: line.id, words: line.label, at: x(line.date) })),
    TEXT,
    left,
    right,
  )
  const keyBottom = key.rows * 22 + 6
  const top = keyBottom + changes.rows * ROW + 12
  const bottom = height - 64
  const y = (score: number) => bottom - ((score - scale.low) / (scale.high - scale.low)) * (bottom - top)

  const scores: PlacedScore[] = (['benchmarks', 'progressPoints'] as const).flatMap((list) =>
    byDate(data[list]).map((score) => ({ list, score, x: x(score.date), y: y(score.score) })),
  )
  const ticks = dateTicks([...scoreDates, ...goalDates], x, 50)
  return { scale, left, right, top, bottom, keyBottom, key: key.entries, changes: changes.placed, scores, ticks, x, y }
}

function arrangeKey(data: GraphData, left: number, right: number) {
  const wanted: [MarkName, string, boolean][] = [
    ['progressPoints', 'Progress check', data.progressPoints.length > 0],
    ['benchmarks', 'Benchmark', data.benchmarks.length > 0],
    ['aimline', 'Aimline', data.goalLine !== null],
    ['change', 'Change in teaching', data.phaseLines.length > 0],
  ]
  let x = left
  let row = 0
  const entries = wanted
    .filter(([, , shown]) => shown)
    .map(([mark, words]) => {
      const width = 30 + textWidth(words, TEXT) + 26
      if (x > left && x + width > right) {
        x = left
        row++
      }
      const entry = { mark, words, x, y: row * 22 + 4 }
      x += width
      return entry
    })
  return { entries, rows: row + 1 }
}

/** A label goes above its mark, or below, or is left to the list if neither has room. */
function placeLabels(data: GraphData, { scores, left, right, top, bottom, x, y }: ReturnType<typeof arrange>) {
  type Box = { x1: number; x2: number; y1: number; y2: number }
  const taken: Box[] = scores.map((mark) => ({ x1: mark.x - 7, x2: mark.x + 7, y1: mark.y - 7, y2: mark.y + 7 }))
  const goal = data.goalLine
  // The goal goes first, because it matters most.
  const wanted = [
    ...(goal ? [{ id: 'goal', words: goalLabel(goal), x: x(goal.endDate), y: y(goal.endScore) }] : []),
    ...scores.map((mark) => ({ id: mark.score.id, words: mark.score.label, x: mark.x, y: mark.y })),
  ]
  return wanted.flatMap((label) => {
    if (!label.words) return []
    const words = shorten(label.words, TEXT, 160)
    const width = textWidth(words, TEXT)
    const middle = Math.max(left + width / 2, Math.min(label.x, right - width / 2))
    for (const baseline of [label.y - 12, label.y + 22]) {
      const box = { x1: middle - width / 2, x2: middle + width / 2, y1: baseline - TEXT, y2: baseline + 3 }
      const clear = taken.every((b) => box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2)
      if (clear && box.y1 >= top - 6 && box.y2 <= bottom) {
        taken.push(box)
        return [{ id: label.id, words, x: middle, y: baseline }]
      }
    }
    return []
  })
}

const goalLabel = (goal: NonNullable<GraphData['goalLine']>) => `${goal.label || 'Goal'}: ${goal.endScore}`

interface Props {
  data: GraphData
  width: number
  height: number
  /** Read out in place of the picture. */
  description: string
}

export function Graph({ data, width, height, description }: Props) {
  const plan = arrange(data, width, height)
  const { left, right, top, bottom, x, y } = plan
  const { goalLine } = data
  const benchmarks = plan.scores.filter((placed) => placed.list === 'benchmarks')

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role="img"
      aria-label={description}
      fontFamily="Arial, Helvetica, sans-serif"
      fontSize={TEXT}
      fill={INK}
    >
      {plan.key.map((entry) => (
        <g key={entry.mark} transform={`translate(${entry.x} ${entry.y})`}>
          <KeyMark mark={entry.mark} />
          <text x={30} y={12.5}>
            {entry.words}
          </text>
        </g>
      ))}

      {plan.scale.ticks.map((tick) => (
        <g key={tick}>
          <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke={GRID} />
          <text x={left - 8} y={y(tick) + 4.5} textAnchor="end" fill={QUIET}>
            {tick}
          </text>
        </g>
      ))}
      <path d={`M${left} ${top}V${bottom}H${right}`} fill="none" stroke={QUIET} />
      <text transform={`translate(14 ${(top + bottom) / 2}) rotate(-90)`} textAnchor="middle" fontWeight="bold">
        {shorten(data.yAxisLabel, TEXT, bottom - top)}
      </text>
      <text x={(left + right) / 2} y={height - 6} textAnchor="middle" fontWeight="bold">
        {shorten(data.xAxisLabel, TEXT, right - left)}
      </text>
      {plan.ticks.map((tick) => (
        <g key={tick.date} fill={QUIET} textAnchor="middle">
          <line x1={x(tick.date)} x2={x(tick.date)} y1={bottom} y2={bottom + 5} stroke={QUIET} />
          {tick.labelled && (
            <text x={x(tick.date)} y={bottom + 19}>
              {shortDay(tick.date)}
            </text>
          )}
          {tick.year && (
            <text x={x(tick.date)} y={bottom + 35}>
              {tick.year}
            </text>
          )}
        </g>
      ))}

      {data.phaseLines.map((line) => {
        const label = plan.changes.find((placed) => placed.id === line.id)
        return (
          <g key={line.id}>
            <line
              x1={x(line.date)}
              x2={x(line.date)}
              y1={label ? plan.keyBottom + label.row * ROW + 2 : top}
              y2={bottom}
              {...CHANGE_STROKE}
            />
            {label && (
              <text
                x={label.x}
                y={plan.keyBottom + label.row * ROW + 13}
                {...HALO}
              >
                {label.words}
              </text>
            )}
          </g>
        )
      })}

      {goalLine && (
        <line
          x1={x(goalLine.startDate)}
          y1={y(goalLine.startScore)}
          x2={x(goalLine.endDate)}
          y2={y(goalLine.endScore)}
          {...AIMLINE_STROKE}
        />
      )}
      <polyline
        points={benchmarks.map((placed) => `${placed.x},${placed.y}`).join(' ')}
        fill="none"
        stroke={BENCHMARK}
        strokeWidth={2}
        strokeDasharray="1 5"
        strokeLinecap="round"
      />
      {plan.scores.map(({ list, score, x, y }) =>
        list === 'benchmarks' ? (
          <BenchmarkMark key={score.id} x={x} y={y} />
        ) : (
          <ProgressMark key={score.id} x={x} y={y} />
        ),
      )}
      {placeLabels(data, plan).map((label) => (
        <text key={label.id} x={label.x} y={label.y} textAnchor="middle" {...HALO}>
          {label.words}
        </text>
      ))}
    </svg>
  )
}

/** A white edge keeps words readable where they cross a line. */
const HALO = { stroke: '#ffffff', strokeWidth: 4, paintOrder: 'stroke' } as const
