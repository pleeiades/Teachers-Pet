import { detectType, saveAsset } from '../storage/assets.ts'

/** Where the copied pictures are served from: this app's own address, never ARASAAC's. */
export const pictureUrl = (id: number) => `/library/pictures/${id}.png`

/** Stores a library picture on the device, so the work that uses it opens offline. Returns its asset ID. */
export async function savePicture(id: number): Promise<string> {
  const response = await fetch(pictureUrl(id), { credentials: 'omit' })
  if (!response.ok) throw new Error(`Picture ${id} answered ${response.status}`)
  const bytes = await response.arrayBuffer()
  if (detectType(bytes) !== 'image/png') throw new Error(`Picture ${id} is not a picture`)
  return saveAsset(new Blob([bytes]))
}

/** Where recorded words are served from. Each is named by a code made from the word. */
const recordingUrl = (name: string) => `/library/voice/olivia/${name}.mp3`

/** Stores a recorded word on the device, so a board speaks offline. Returns its asset ID. */
export async function saveRecording(name: string): Promise<string> {
  const response = await fetch(recordingUrl(name), { credentials: 'omit' })
  if (!response.ok) throw new Error(`Recording ${name} answered ${response.status}`)
  const bytes = await response.arrayBuffer()
  if (detectType(bytes) !== 'audio/mpeg') throw new Error(`Recording ${name} is not a sound`)
  return saveAsset(new Blob([bytes]))
}
