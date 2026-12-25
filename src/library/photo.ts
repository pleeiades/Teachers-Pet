import { saveAsset } from '../storage/assets.ts'

/** Sharp enough for a full-page picture in print, and small enough to store hundreds. */
const LONGEST_SIDE = 1200

/**
 * Shrinks and stores the teacher's own picture. Redrawing it also drops anything
 * hidden in the file, such as where a photo was taken. Returns its asset ID.
 */
export async function savePhoto(file: Blob): Promise<string> {
  const picture = await createImageBitmap(file)
  try {
    const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(picture.width * scale))
    canvas.height = Math.max(1, Math.round(picture.height * scale))
    const pen = canvas.getContext('2d')!
    // JPEG has no see-through parts, and they would turn black.
    pen.fillStyle = 'white'
    pen.fillRect(0, 0, canvas.width, canvas.height)
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
    if (!blob) throw new Error('The picture could not be converted.')
    return await saveAsset(blob)
  } finally {
    picture.close()
  }
}
