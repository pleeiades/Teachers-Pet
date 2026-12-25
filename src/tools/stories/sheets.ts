import type { StoryData, StoryLayout, StoryPage } from './model.ts'
import { finishedPages } from './pages.ts'

/** Inside the margins of an A4 page, in millimetres. The height leaves room for browsers that add a header. */
export const SHEET = { width: 186, height: 255 } as const

const MM_PER_POINT = 25.4 / 72
const LINE_HEIGHT = 1.4
const SMALLEST = 6

const SLOTS = {
  one: { count: 1, cols: 1, rows: 1 },
  two: { count: 2, cols: 1, rows: 2 },
  four: { count: 4, cols: 2, rows: 2 },
} as const

const POINTS: Record<StoryLayout['perSheet'], Record<StoryLayout['textSize'], number>> = {
  one: { medium: 24, large: 30, 'extra-large': 38 },
  two: { medium: 20, large: 24, 'extra-large': 30 },
  four: { medium: 15, large: 18, 'extra-large': 22 },
}

export type Slot = { kind: 'title'; image: string | null } | { kind: 'page'; page: StoryPage; number: number }

/** Splits a story into printed sheets, each a list of what goes on it. */
export function toSheets(data: StoryData): Slot[][] {
  const pages = finishedPages(data)
  if (pages.length === 0) return []
  const slots: Slot[] = pages.map((page, i) => ({ kind: 'page', page, number: i + 1 }))
  if (data.layout.titlePage) {
    slots.unshift({ kind: 'title', image: pages.find((page) => page.image)?.image ?? null })
  }
  const { count } = SLOTS[data.layout.perSheet]
  return Array.from({ length: Math.ceil(slots.length / count) }, (_, i) => slots.slice(i * count, (i + 1) * count))
}

export const needsCredit = (data: StoryData) => finishedPages(data).some((page) => page.image && page.arasaacId)

/**
 * The size, in points, to print some words at: what the teacher chose, or
 * smaller if a long sentence wouldn't fit. Letters are counted as wider than
 * they usually are, so the estimate errs towards fitting.
 */
export function fitText(words: string, layout: StoryLayout, hasImage: boolean, scale = 1): number {
  const { cols, rows } = SLOTS[layout.perSheet]
  const width = SHEET.width / cols - 14
  const height = (SHEET.height / rows - 24) * (hasImage ? 0.45 : 1)
  let points = POINTS[layout.perSheet][layout.textSize] * scale
  while (points > SMALLEST && linesNeeded(words, width / (points * MM_PER_POINT * 0.52)) * points * MM_PER_POINT * LINE_HEIGHT > height) {
    points -= 1
  }
  return points
}

function linesNeeded(words: string, perLine: number): number {
  let lines = 0
  for (const paragraph of words.split('\n')) {
    let used = 0
    lines += 1
    for (const word of paragraph.split(/\s+/)) {
      if (used > 0 && used + 1 + word.length > perLine) {
        lines += 1
        used = 0
      }
      used += (used > 0 ? 1 : 0) + word.length
      // A word longer than the line is broken across several.
      while (used > perLine) {
        lines += 1
        used -= perLine
      }
    }
  }
  return lines
}
