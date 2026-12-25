import { saveAsset } from '../../storage/assets.ts'

/** Sharp enough to fill an A4 page, and about a tenth of a phone photo's size. */
const LONGEST_SIDE = 1600
const QUALITY = 0.85
const MAX_FILE_BYTES = 50 * 1024 * 1024

export class PhotoError extends Error {}

/**
 * Redraws a chosen photo smaller and stores it. Redrawing also leaves behind
 * what a phone hides in the file, such as where and when the photo was taken.
 */
export async function savePhoto(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new PhotoError('That photo is too large. Choose one under 50 MB.')
  const photo = await createImageBitmap(file).catch(() => {
    throw new PhotoError('That file couldn’t be opened as a photo. Try a JPEG or PNG.')
  })
  try {
    const scale = Math.min(1, LONGEST_SIDE / Math.max(photo.width, photo.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(photo.width * scale))
    canvas.height = Math.max(1, Math.round(photo.height * scale))
    const context = canvas.getContext('2d')!
    // JPEG has no transparency, and a see-through picture would turn black.
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(photo, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY))
    if (!blob) throw new PhotoError('That photo couldn’t be prepared. Try a smaller one.')
    return await saveAsset(blob)
  } finally {
    photo.close()
  }
}

export const photoProblem = (error: unknown) =>
  error instanceof PhotoError ? error.message : 'That photo couldn’t be saved.'
