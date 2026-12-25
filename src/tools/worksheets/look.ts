import type { Look, Mark, Stamp } from './model.ts'

export interface Font {
  name: string
  family: string
  weight: number
  /** Height of a 7 as a share of the type size. A size on the keypad is the height of a digit in every font. */
  digit: number
}

/** Each font's file is loaded in WorksheetEditor.tsx. */
export const FONTS: Record<Look['font'], Font> = {
  andika: { name: 'Clear', family: 'Andika', weight: 400, digit: 0.713 },
  handwriting: { name: 'Queensland handwriting', family: 'Edu QLD Beginner', weight: 500, digit: 0.675 },
  comic: { name: 'Comic', family: 'Comic Neue', weight: 400, digit: 0.661 },
  typed: { name: 'Typed', family: 'Arimo', weight: 400, digit: 0.688 },
}

/** Every colour is dark enough to read on white paper. */
export const COLOURS: Record<Look['colour'], { name: string; value: string }> = {
  blue: { name: 'Blue', value: '#1a3a9c' },
  black: { name: 'Black', value: '#111111' },
  red: { name: 'Red', value: '#b3261e' },
  green: { name: 'Green', value: '#1c6b34' },
  purple: { name: 'Purple', value: '#6a2c91' },
}

/** How every worksheet looked before there was a choice. Older ones are saved without a look. */
export const FIRST_LOOK: Look = { keypads: ['maths'], words: [], font: 'andika', colour: 'blue' }

/** Drawn as lines, because fonts disagree about these. A digit is 1000 units high and centred on 0,0. */
export const SHAPES: Record<string, { name: string; path: string; filled?: boolean }> = {
  '✓': { name: 'tick', path: 'M-380 60L-120 360L400 -360' },
  '✗': { name: 'cross', path: 'M-350 -350L350 350M350 -350L-350 350' },
  '○': { name: 'circle', path: 'M450 0A450 450 0 1 1 -450 0A450 450 0 1 1 450 0Z' },
  '●': { name: 'dot', path: 'M260 0A260 260 0 1 1 -260 0A260 260 0 1 1 260 0Z', filled: true },
  '—': { name: 'line', path: 'M-500 0L500 0' },
}
export const SHAPE_STROKE = 110

const NAMES: Record<string, string> = {
  '+': 'plus',
  '−': 'minus',
  '×': 'times',
  '÷': 'divided by',
  '=': 'equals',
  '.': 'full stop',
  ',': 'comma',
  '?': 'question mark',
  '!': 'exclamation mark',
  '’': 'apostrophe',
  '“': 'opening quotation mark',
  '”': 'closing quotation mark',
}

/** What to call a symbol in a sentence or to a screen reader. */
export function nameOf(symbol: string): string {
  if (/^[A-Z]$/.test(symbol)) return `capital ${symbol}`
  return SHAPES[symbol]?.name ?? NAMES[symbol] ?? symbol
}

/** What to call something placed, which might be a picture. */
export function labelOf({ symbol, picture }: Stamp): string {
  if (!picture) return nameOf(symbol)
  return /\bpicture\b/i.test(symbol) ? symbol : `${symbol} picture`
}

export const sameStamp = (a: Stamp | null, b: Stamp) => a?.symbol === b.symbol && a.picture?.image === b.picture?.image

/** A picture needs more room than a digit to be clear. */
const PICTURE_SCALE = 2.5

/** How high something is on the page, as a share of the page's width. */
export const heightOf = ({ picture, size }: Pick<Mark, 'picture' | 'size'>) => (picture ? size * PICTURE_SCALE : size)

/** ARASAAC's licence asks for credit wherever its pictures are printed. */
export const needsCredit = (marks: Mark[]) => marks.some((mark) => mark.picture?.arasaacId)

const css = ({ weight, family }: Font, size: number) => `${weight} ${size}px "${family}", sans-serif`

/** Waits for a font, so nothing prints in the wrong one. */
export async function loadFont(font: Look['font'], marks: Mark[]): Promise<void> {
  const text = marks.map((mark) => mark.symbol).join('')
  if (text) await document.fonts.load(css(FONTS[font], 100), text).catch(() => undefined)
}

/** Draws a symbol on a canvas exactly as Glyph.tsx shows it on the screen. */
export function drawMark(pen: CanvasRenderingContext2D, symbol: string, look: Look, x: number, y: number, height: number) {
  const colour = COLOURS[look.colour].value
  const shape = SHAPES[symbol]
  pen.save()
  pen.translate(x, y)
  if (shape) {
    pen.scale(height / 1000, height / 1000)
    pen.fillStyle = pen.strokeStyle = colour
    pen.lineWidth = SHAPE_STROKE
    pen.lineCap = pen.lineJoin = 'round'
    const path = new Path2D(shape.path)
    if (shape.filled) pen.fill(path)
    else pen.stroke(path)
  } else {
    // Drawn at a large size and scaled down, because the pen works in millimetres and tiny type is uneven.
    const font = FONTS[look.font]
    pen.scale(height / 1000, height / 1000)
    pen.fillStyle = colour
    pen.font = css(font, 1000 / font.digit)
    pen.textAlign = 'center'
    pen.textBaseline = 'alphabetic'
    pen.fillText(symbol, 0, 500)
  }
  pen.restore()
}
