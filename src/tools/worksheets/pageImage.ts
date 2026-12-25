import { db } from '../../storage/db.ts'
import { saveAsset } from '../../storage/assets.ts'
import type { WorksheetPage } from './model.ts'

/** Longest side of a stored page. On A4 this prints at about 190 dots per inch. */
export const LONGEST_SIDE = 2200

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser has no memory left for another page.')
  // JPEG has no transparency, so clear areas would otherwise turn black.
  context.fillStyle = 'white'
  context.fillRect(0, 0, canvas.width, canvas.height)
  return { canvas, context }
}

export function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The page couldn’t be turned into a picture.'))),
      'image/jpeg',
      0.9,
    )
  })
}

/** Frees a canvas now. Safari otherwise runs out of canvas memory partway through a long file. */
export function releaseCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0
  canvas.height = 0
}

export async function savePage(canvas: HTMLCanvasElement): Promise<WorksheetPage> {
  const { width, height } = canvas
  const image = await saveAsset(await toJpeg(canvas))
  releaseCanvas(canvas)
  return { image, width, height }
}

/** Draws a photo or scan the right way up, shrunk if it's larger than a page needs. */
export async function drawPicture(blob: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
  const scale = Math.min(1, LONGEST_SIDE / Math.max(bitmap.width, bitmap.height))
  const { canvas, context } = makeCanvas(bitmap.width * scale, bitmap.height * scale)
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas
}

export async function loadPage(page: WorksheetPage): Promise<Blob> {
  const asset = await db.assets.get(page.image)
  if (!asset) throw new Error('The picture of this page is missing.')
  return new Blob([asset.bytes], { type: asset.type })
}

/** Turns a page a quarter to the right. */
export async function turnPage(page: WorksheetPage): Promise<WorksheetPage> {
  const upright = await drawPicture(await loadPage(page))
  const { canvas, context } = makeCanvas(upright.height, upright.width)
  context.translate(canvas.width, 0)
  context.rotate(Math.PI / 2)
  context.drawImage(upright, 0, 0)
  releaseCanvas(upright)
  return savePage(canvas)
}
