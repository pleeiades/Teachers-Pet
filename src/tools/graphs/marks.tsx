/** Written as plain attributes, because a PDF's copy of the graph can't see the app's styles. */
export const INK = '#17263a'
export const QUIET = '#4c5b6d'
export const GRID = '#dde4e9'
/** Checked for colour-blind readers. Each one also has its own shape. */
export const BENCHMARK = '#1f63c4'
export const PROGRESS = '#7b3c8c'
export const AIMLINE = '#d9480f'

export function BenchmarkMark({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r={7} fill={BENCHMARK} stroke="#ffffff" strokeWidth={2} />
}

export function ProgressMark({ x, y }: { x: number; y: number }) {
  const path = `M${x - 5} ${y - 5}l10 10m0 -10l-10 10`
  return (
    <g fill="none" strokeLinecap="round">
      <path d={path} stroke="#ffffff" strokeWidth={6} />
      <path d={path} stroke={PROGRESS} strokeWidth={3} />
    </g>
  )
}

export const AIMLINE_STROKE = { stroke: AIMLINE, strokeWidth: 2, strokeDasharray: '9 5' }
export const CHANGE_STROKE = { stroke: QUIET, strokeWidth: 1.5, strokeDasharray: '3 3' }

export type MarkName = 'benchmarks' | 'progressPoints' | 'aimline' | 'change'

/** The mark as it appears in the key, drawn around a 24 by 16 box. */
export function KeyMark({ mark }: { mark: MarkName }) {
  switch (mark) {
    case 'benchmarks':
      return <BenchmarkMark x={12} y={8} />
    case 'progressPoints':
      return <ProgressMark x={12} y={8} />
    case 'aimline':
      return <line x1={0} y1={8} x2={24} y2={8} {...AIMLINE_STROKE} />
    case 'change':
      return <line x1={12} y1={0} x2={12} y2={16} {...CHANGE_STROKE} />
  }
}

export function MarkIcon({ mark }: { mark: MarkName }) {
  return (
    <svg viewBox="0 0 24 16" className="h-4 w-6 shrink-0" aria-hidden="true">
      <KeyMark mark={mark} />
    </svg>
  )
}
