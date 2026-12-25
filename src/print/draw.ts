import { db } from '../storage/db.ts'
import { makePdf, pdfName, type PdfPage } from './pdf.ts'

/**
 * Drawing for printed pages. A page is drawn on a canvas in millimetres, so the
 * same code can fill a preview on screen and a sharp page in a PDF.
 */
export type Pen = CanvasRenderingContext2D

export interface Size {
  width: number
  height: number
}

export interface Box extends Size {
  x: number
  y: number
}

export const FONT = 'Arial, Helvetica, sans-serif'
export const LINE_HEIGHT = 1.15
export const CREDIT =
  'Pictograms: Sergio Palao for ARASAAC (arasaac.org), property of the Government of Aragón. Licence: CC BY-NC-SA 4.0'

const PRINT_DOTS_PER_MM = 300 / 25.4

/** Clears a canvas to white paper and returns a pen that works in millimetres. */
export function startPage(canvas: HTMLCanvasElement, paper: Size, dotsPerMm: number): Pen {
  canvas.width = Math.round(paper.width * dotsPerMm)
  canvas.height = Math.round(paper.height * dotsPerMm)
  const pen = canvas.getContext('2d', { alpha: false })
  if (!pen) throw new Error('This browser could not draw the page.')
  pen.fillStyle = 'white'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.scale(dotsPerMm, dotsPerMm)
  pen.imageSmoothingQuality = 'high'
  pen.fillStyle = 'black'
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  return pen
}

export async function pagesToPdf(
  title: string,
  paper: Size,
  pages: ((pen: Pen) => void | Promise<void>)[],
): Promise<File> {
  // One canvas for every page, because older iPads run out of memory with several.
  const canvas = document.createElement('canvas')
  const ready: PdfPage[] = []
  for (const draw of pages) {
    await draw(startPage(canvas, paper, PRINT_DOTS_PER_MM))
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.92))
    if (!blob) throw new Error('This browser could not make the page.')
    const jpeg = new Uint8Array(await blob.arrayBuffer())
    ready.push({ jpeg, pixels: { width: canvas.width, height: canvas.height }, paper })
  }
  canvas.width = canvas.height = 0
  const pdf = makePdf(ready)
  return new File([pdf], pdfName(title), { type: pdf.type })
}

/** Opens a stored picture for drawing, or gives null if it isn't on this device. */
export async function loadPicture(assetId: string): Promise<ImageBitmap | null> {
  const asset = await db.assets.get(assetId)
  return asset ? createImageBitmap(new Blob([asset.bytes], { type: asset.type })) : null
}

/** Draws a picture as large as it can be in the middle of a box, without stretching it. */
export function drawPicture(pen: Pen, picture: ImageBitmap, box: Box): void {
  const scale = Math.min(box.width / picture.width, box.height / picture.height)
  const { width, height } = { width: picture.width * scale, height: picture.height * scale }
  pen.drawImage(picture, box.x + (box.width - width) / 2, box.y + (box.height - height) / 2, width, height)
}

/** Splits words over lines, or returns null if they don't fit in that many. `measure` gives a line's width. */
export function wrap(words: string, width: number, lines: number, measure: (line: string) => number): string[] | null {
  const result: string[] = []
  for (const word of words.trim().split(/\s+/)) {
    if (measure(word) > width) return null
    const last = result.at(-1)
    if (last !== undefined && measure(`${last} ${word}`) <= width) result[result.length - 1] = `${last} ${word}`
    else result.push(word)
  }
  return result.length <= lines ? result : null
}

export const bold = (size: number) => `bold ${size}px ${FONT}`

/** The largest type that fits some words in a space, on three lines at most. */
export function fitText(
  pen: Pen,
  words: string,
  room: Size,
  largest: number,
  smallest: number,
  font: (size: number) => string = bold,
): { size: number; lines: string[] } {
  for (let size = largest; size >= smallest; size *= 0.94) {
    const lines = Math.min(3, Math.floor(room.height / (size * LINE_HEIGHT)))
    if (lines < 1) continue
    pen.font = font(size)
    const fitted = wrap(words, room.width, lines, (line) => pen.measureText(line).width)
    if (fitted) return { size, lines: fitted }
  }
  return { size: smallest, lines: [words.trim()] }
}
