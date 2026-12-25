import type { Day } from './days.ts'
import type { GraphData } from './model.ts'

/** Works out where everything on a graph goes. No drawing happens here. */

export const time = (day: Day) => Date.parse(day)

/** A step of 1, 2 or 5 times a power of ten, so the axis reads in familiar numbers. */
function niceStep(range: number, count: number): number {
  const rough = range / count
  const power = 10 ** Math.floor(Math.log10(rough))
  return power * ([1, 2, 5].find((n) => n * power >= rough) ?? 10)
}

export interface Scale {
  low: number
  high: number
  ticks: number[]
}

/** Uses the teacher's limits, but always stretches far enough to show every score. */
export function scoreScale(data: GraphData, lines = 6): Scale {
  const scores = [...data.benchmarks, ...data.progressPoints].map((point) => point.score)
  if (data.goalLine) scores.push(data.goalLine.startScore, data.goalLine.endScore)

  const smallest = Math.min(data.yAxisMin ?? 0, ...scores)
  let largest = Math.max(data.yAxisMax ?? -Infinity, ...scores)
  if (!Number.isFinite(largest)) largest = smallest + 100
  if (largest <= smallest) largest = smallest + 10

  const step = niceStep(largest - smallest, lines)
  const fixedLow = data.yAxisMin === smallest
  const fixedHigh = data.yAxisMax === largest
  const low = fixedLow ? smallest : Math.floor(smallest / step) * step
  // Headroom, so the top score and its label aren't pressed against the edge.
  const high = fixedHigh ? largest : Math.ceil((largest + step * 0.25) / step) * step

  const ticks: number[] = []
  for (let n = Math.ceil(low / step); n * step <= high + step * 1e-6; n++) {
    ticks.push(Number((n * step).toPrecision(12)))
  }
  return { low, high, ticks }
}

export interface DateTick {
  date: Day
  /** Left out where labels would run into each other. */
  labelled: boolean
  /** Shown on the first label, and again whenever the year changes. */
  year: string | null
}

export function dateTicks(dates: Day[], place: (date: Day) => number, gap: number): DateTick[] {
  let lastX = -Infinity
  let lastYear = ''
  return [...new Set(dates)].sort().map((date) => {
    const labelled = place(date) - lastX >= gap
    if (!labelled) return { date, labelled, year: null }
    lastX = place(date)
    const year = date.slice(0, 4)
    const changed = year !== lastYear
    lastYear = year
    return { date, labelled, year: changed ? year : null }
  })
}

/** Close enough for spacing labels, without measuring them in a browser. */
export const textWidth = (words: string, size: number) => words.length * size * 0.56

export function shorten(words: string, size: number, width: number): string {
  if (textWidth(words, size) <= width) return words
  return `${words.slice(0, Math.max(1, Math.floor(width / (size * 0.56)) - 1)).trimEnd()}…`
}

export interface Placed {
  id: string
  words: string
  /** Left edge of the words. */
  x: number
  row: number
}

/** Puts each label beside its line, using another row when two would overlap. */
export function stackLabels(
  labels: { id: string; words: string; at: number }[],
  size: number,
  left: number,
  right: number,
): { placed: Placed[]; rows: number } {
  const rowEnds: number[] = []
  const placed = labels
    .filter((label) => label.words)
    .sort((a, b) => a.at - b.at)
    .map(({ id, words, at }) => {
      const fitted = shorten(words, size, right - left)
      const width = textWidth(fitted, size)
      const x = Math.max(left, Math.min(at + 4, right - width))
      let row = rowEnds.findIndex((end) => end + 8 <= x)
      if (row === -1) row = rowEnds.length
      rowEnds[row] = x + width
      return { id, words: fitted, x, row }
    })
  return { placed, rows: rowEnds.length }
}
