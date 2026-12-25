import { count } from '../../app/dates.ts'
import { fullDay } from './days.ts'
import { time } from './layout.ts'
import type { GraphData } from './model.ts'
import { latestScore } from './records.ts'

const rounded = (n: number) => Number(n.toFixed(1))

/** The latest score and how it compares with the aimline that day. */
export function describeLatest(data: GraphData): string | null {
  const latest = latestScore(data)
  if (!latest) return null
  const sentence = `Latest score: ${latest.score} on ${fullDay(latest.date)}`
  const expected = aimOn(data, latest.date)
  if (expected === null) return `${sentence}.`
  const gap = rounded(latest.score - expected)
  if (gap === 0) return `${sentence}, on the aimline.`
  return `${sentence}, ${Math.abs(gap)} ${gap > 0 ? 'above' : 'below'} the aimline.`
}

function aimOn({ goalLine }: GraphData, date: string): number | null {
  if (!goalLine) return null
  const [from, to, at] = [goalLine.startDate, goalLine.endDate, date].map(time) as [number, number, number]
  if (at < from || at > to || from === to) return null
  return goalLine.startScore + ((at - from) / (to - from)) * (goalLine.endScore - goalLine.startScore)
}

export function describeGraph(name: string, data: GraphData): string {
  const total = data.benchmarks.length + data.progressPoints.length
  return [`Graph of ${data.measure} for ${name}, with ${count(total, 'score')}.`, describeLatest(data)]
    .filter(Boolean)
    .join(' ')
}
