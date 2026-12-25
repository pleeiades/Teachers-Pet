import { useState, type ReactNode } from 'react'
import { attempt } from '../../app/toast.ts'
import { photoProblem, savePhoto } from './photo.ts'

/** Opens the device's photo chooser, which offers the camera on phones and tablets. */
export function PhotoButton({
  children,
  multiple = false,
  className = 'button',
  onPhotos,
}: {
  children: ReactNode
  multiple?: boolean
  className?: string
  onPhotos: (images: string[]) => Promise<void>
}) {
  const [busy, setBusy] = useState(false)

  const add = async (files: File[]) => {
    if (files.length === 0) return
    setBusy(true)
    const images: string[] = []
    // One at a time, because several full-size photos at once can crash a phone's browser.
    for (const file of files) {
      const image = await attempt(() => savePhoto(file), photoProblem)
      if (image) images.push(image)
    }
    if (images.length > 0) await attempt(() => onPhotos(images), 'The photo couldn’t be added.')
    setBusy(false)
  }

  return (
    <label className={`${className} story-photo-button`} aria-busy={busy}>
      {busy ? 'Adding…' : children}
      <input
        type="file"
        accept="image/*"
        multiple={multiple}
        disabled={busy}
        className="absolute inset-0 cursor-pointer text-[0] opacity-0"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = '' // Lets the same photo be chosen again.
          void add(files)
        }}
      />
    </label>
  )
}
