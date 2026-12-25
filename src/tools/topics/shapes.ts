import type { Pen } from '../../print/draw.ts'
import type { WorksheetKind } from './model.ts'

/**
 * A small shape in the corner tells the worksheets apart. It says nothing about
 * how much support a sheet gives, so students don't compare.
 */
export const SHAPES: Record<WorksheetKind, { name: string; path: string }> = {
  match: { name: 'circle', path: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z' },
  trace: { name: 'square', path: 'M3 3h18v18h-18z' },
  write: { name: 'triangle', path: 'M12 2.5l10.5 18.5h-21z' },
  sentences: { name: 'star', path: 'M12 1.5l3.2 7 7.6.8-5.7 5.1 1.6 7.6-6.7-3.9-6.7 3.9 1.6-7.6-5.7-5.1 7.6-.8z' },
}

/** `x` and `y` are the top left corner. */
export function drawShape(pen: Pen, kind: WorksheetKind, x: number, y: number, size: number): void {
  pen.save()
  pen.translate(x, y)
  pen.scale(size / 24, size / 24)
  pen.lineWidth = 2
  pen.lineJoin = 'round'
  pen.stroke(new Path2D(SHAPES[kind].path))
  pen.restore()
}
