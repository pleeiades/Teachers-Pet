import type { Mark, WorksheetPage } from './model.ts'
import { drawPicture, loadPage, releaseCanvas, toJpeg } from './pageImage.ts'
import { writePdf, type PdfPage } from './writePdf.ts'

export async function makePdf(title: string, pages: WorksheetPage[], marks: Mark[]): Promise<File> {
  const ready: PdfPage[] = []
  for (const [index, page] of pages.entries()) {
    // Redrawn so the PDF always holds a plain colour JPEG, whatever a restored backup contained.
    const canvas = await drawPicture(await loadPage(page))
    const size = { width: canvas.width, height: canvas.height }
    const jpeg = new Uint8Array(await (await toJpeg(canvas)).arrayBuffer())
    releaseCanvas(canvas)
    ready.push({ page: { ...page, ...size }, marks: marks.filter((mark) => mark.page === index), jpeg })
  }
  return new File([writePdf(ready)], `${fileName(title)}.pdf`, { type: 'application/pdf' })
}

/** Leaves out characters that Windows, macOS or OneDrive refuse in a name. */
export function fileName(title: string): string {
  const safe = title.replace(/[\\/:*?"<>|#%\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '')
  return safe.slice(0, 100).trim() || 'Worksheet'
}
