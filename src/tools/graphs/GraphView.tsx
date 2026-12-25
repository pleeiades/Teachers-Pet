import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { describeGraph } from './describe.ts'
import { fullDay } from './days.ts'
import { Graph, arrange, hasAnything, type PlacedScore } from './Graph.tsx'
import type { GraphData } from './model.ts'
import { SCORE_NAMES } from './records.ts'

const REACH = 32

/** The graph on screen, drawn to fit, with a score's details under the pointer or finger. */
export function GraphView({ name, data }: { name: string; data: GraphData }) {
  const holder = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [near, setNear] = useState<PlacedScore | null>(null)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)))
    observer.observe(holder.current!)
    return () => observer.disconnect()
  }, [])

  const height = Math.round(Math.max(300, Math.min(width * 0.55, 480)))

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = holder.current!.getBoundingClientRect()
    const distance = ({ x, y }: PlacedScore) => Math.hypot(x - (event.clientX - box.left), y - (event.clientY - box.top))
    const closest = arrange(data, width, height).scores.sort((a, b) => distance(a) - distance(b))[0]
    setNear(closest && distance(closest) <= REACH ? closest : null)
  }

  return (
    <div className="rounded-xl border border-line bg-paper p-2 md:p-4">
      {/* Always here, because its width decides the size of the graph. */}
      <div
        ref={holder}
        className="relative"
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setNear(null)}
      >
        {!hasAnything(data) ? (
          <p className="px-4 py-20 text-center text-quiet">The graph appears here once you add a score.</p>
        ) : (
          width > 0 && <Graph data={data} width={width} height={height} description={describeGraph(name, data)} />
        )}
        {near && <Details placed={near} width={width} />}
      </div>
    </div>
  )
}

function Details({ placed: { list, score, x, y }, width }: { placed: PlacedScore; width: number }) {
  const across = Math.max(80, Math.min(x, width - 80))
  const below = y < 110
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute w-40 rounded-md bg-ink px-3 py-2 text-center text-sm leading-snug text-white"
      style={{ left: across, top: below ? y + 14 : y - 14, transform: `translate(-50%, ${below ? '0' : '-100%'})` }}
    >
      <strong className="block font-graph text-lg">{score.score}</strong>
      {SCORE_NAMES[list]}, {fullDay(score.date)}
      {score.label && <span className="block wrap-anywhere">{score.label}</span>}
    </div>
  )
}
