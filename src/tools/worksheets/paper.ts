/** Millimetres. */
export const A4 = { short: 210, long: 297 }
/** Most printers can't reach the edge, so a page that isn't already A4 gets this much room. */
const MARGIN = 6

export interface Placement {
  paper: { width: number; height: number }
  /** Where the page sits on the paper, from its top left corner. */
  x: number
  y: number
  width: number
  height: number
}

/** An A4 page fills the paper at its true size, so rulers still measure correctly. Others are fitted. */
export function placeOnA4(page: { width: number; height: number }): Placement {
  const wide = page.width > page.height
  const paper = wide ? { width: A4.long, height: A4.short } : { width: A4.short, height: A4.long }
  const shape = page.width / page.height
  const paperShape = paper.width / paper.height
  if (Math.abs(shape / paperShape - 1) < 0.01) return { paper, x: 0, y: 0, ...paper }
  const scale = Math.min((paper.width - 2 * MARGIN) / page.width, (paper.height - 2 * MARGIN) / page.height)
  const width = page.width * scale
  const height = page.height * scale
  return { paper, x: (paper.width - width) / 2, y: (paper.height - height) / 2, width, height }
}
