/** Phones and tablets use the share sheet, which offers Files, OneDrive and so on. */
export function usesShareSheet(file: File): boolean {
  return matchMedia('(pointer: coarse)').matches && Boolean(navigator.canShare?.({ files: [file] }))
}

/** Returns false if the teacher closed the share sheet without choosing. */
export async function deliverFile(file: File): Promise<boolean> {
  if (usesShareSheet(file)) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false
      throw error
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}
