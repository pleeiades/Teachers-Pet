import type { Item } from '../../storage/types.ts'

export function GraphPreview({ item }: { item: Item<'graph'> }) {
  const points = [...item.data.progressPoints, ...item.data.benchmarks]
    .map((point) => ({ x: Date.parse(point.date), y: point.score }))
    .filter((point) => Number.isFinite(point.x))
    .sort((a, b) => a.x - b.x)
  const place = (value: number, all: number[], from: number, to: number) => {
    const low = Math.min(...all)
    const range = Math.max(...all) - low
    return range === 0 ? (from + to) / 2 : from + ((value - low) / range) * (to - from)
  }
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const line = points.map((p) => `${place(p.x, xs, 14, 56)},${place(p.y, ys, 38, 10)}`).join(' ')
  return (
    <svg viewBox="0 0 64 48" className="h-full w-full" preserveAspectRatio="xMidYMin meet">
      <path d="M8 5v38h52" fill="none" stroke="var(--color-quiet)" strokeWidth="1.5" />
      <polyline
        points={line}
        fill="none"
        stroke="var(--color-plum)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
