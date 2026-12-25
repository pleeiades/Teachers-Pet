/** The echidna's winding trail: right, back to the left, then right again to its burrow. */

const LEFT = 62
const RIGHT = 352
const BEND = 42
const ROWS = [78, 162, 246] as const

export const TRAIL = `M${LEFT} ${ROWS[0]}H${RIGHT}A${BEND} ${BEND} 0 0 1 ${RIGHT} ${ROWS[1]}H${LEFT}A${BEND} ${BEND} 0 0 0 ${LEFT} ${ROWS[2]}H${RIGHT}`

const STRAIGHT = RIGHT - LEFT
const CURVE = Math.PI * BEND
const LENGTH = 3 * STRAIGHT + 2 * CURVE

export interface Spot {
  x: number
  y: number
  facing: 'left' | 'right'
}

/** Where the echidna is after going this much of the way, from 0 to 1. */
export function spotOnTrail(gone: number): Spot {
  let along = Math.min(Math.max(gone, 0), 1) * LENGTH
  if (along <= STRAIGHT) return { x: LEFT + along, y: ROWS[0], facing: 'right' }
  along -= STRAIGHT
  if (along <= CURVE) return bend(RIGHT, ROWS[0], along / BEND, 1)
  along -= CURVE
  if (along <= STRAIGHT) return { x: RIGHT - along, y: ROWS[1], facing: 'left' }
  along -= STRAIGHT
  if (along <= CURVE) return bend(LEFT, ROWS[1], along / BEND, -1)
  return { x: LEFT + along - CURVE, y: ROWS[2], facing: 'right' }
}

/** A half circle down to the next row, bulging right (1) or left (-1). It turns around halfway. */
function bend(x: number, top: number, turned: number, side: 1 | -1): Spot {
  const before = turned < Math.PI / 2
  return {
    x: x + side * BEND * Math.sin(turned),
    y: top + BEND * (1 - Math.cos(turned)),
    facing: before === (side === 1) ? 'right' : 'left',
  }
}
