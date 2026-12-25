import { detectType } from '../../storage/assets.ts'
import { ImportError } from './importError.ts'
import { MAX_PAGES, type WorksheetPage } from './model.ts'
import { drawPicture, savePage } from './pageImage.ts'

const MAX_FILE_BYTES = 100 * 1024 * 1024

export type FileKind = 'pdf' | 'picture' | 'office' | 'unknown'

/** Looks at the contents, because a file's name can be wrong. */
export function fileKind(bytes: ArrayBuffer): FileKind {
  if (detectType(bytes)?.startsWith('image/')) return 'picture'
  // The PDF standard lets a little other data come before the marker.
  const start = String.fromCharCode(...new Uint8Array(bytes, 0, Math.min(1024, bytes.byteLength)))
  if (start.includes('%PDF-')) return 'pdf'
  // Word, PowerPoint and Pages files are zip archives. Older Office files have their own marker.
  if (start.startsWith('PK\x03\x04') || start.startsWith('\xd0\xcf\x11\xe0')) return 'office'
  return 'unknown'
}

/** Turns the chosen files into pages, in order. Nothing joins the worksheet unless every file works. */
export async function importFiles(
  files: File[],
  room: number,
  onProgress: (message: string) => void,
): Promise<WorksheetPage[]> {
  const pages: WorksheetPage[] = []
  for (const file of files) {
    const named = files.length > 1 ? `“${file.name}”` : 'This file'
    if (pages.length >= room) throw new ImportError(`A worksheet can have up to ${MAX_PAGES} pages.`)
    if (file.size > MAX_FILE_BYTES) throw new ImportError(`${named} is larger than 100 MB, which is too big to open.`)
    onProgress('Opening your file.')
    const bytes = await file.arrayBuffer()
    const kind = fileKind(bytes)
    if (kind === 'office') {
      throw new ImportError(`${named} isn’t a PDF. In Word or PowerPoint, save it as a PDF first, then open the PDF here.`)
    }
    if (kind === 'unknown') throw new ImportError(`${named} isn’t a PDF or a picture this app can open.`)
    try {
      if (kind === 'pdf') {
        const { readPdf } = await import('./readPdf.ts')
        pages.push(
          ...(await readPdf(bytes, room - pages.length, (page, of) => onProgress(`Getting page ${page} of ${of} ready.`))),
        )
      } else {
        pages.push(await savePage(await drawPicture(new Blob([bytes]))))
      }
    } catch (cause) {
      if (cause instanceof ImportError || (cause as Error | null)?.name === 'QuotaExceededError') throw cause
      throw new ImportError(`${named} couldn’t be opened. It may be damaged. Try saving it again, or take a photo of the page.`, { cause })
    }
  }
  return pages
}

/** A title from the file's name, unless a camera chose the name. */
export function titleFrom(fileName: string, now = new Date()): string {
  const name = fileName.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_+/g, ' ').trim()
  if (/[a-z]{2}/i.test(name.replace(/^(img|image|photo|scan|dsc|pxl|screenshot|document|untitled)/i, ''))) return name
  return `Worksheet, ${now.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })}`
}
