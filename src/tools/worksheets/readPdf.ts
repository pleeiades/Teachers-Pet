import {
  AnnotationMode,
  GlobalWorkerOptions,
  PasswordException,
  getDocument,
} from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { ImportError } from './importError.ts'
import type { WorksheetPage } from './model.ts'
import { LONGEST_SIDE, makeCanvas, savePage } from './pageImage.ts'

GlobalWorkerOptions.workerSrc = workerUrl

/**
 * Turns each page of a PDF into a flat picture. Links, scripts, form fields and
 * hidden text are left behind, and the file itself is never stored.
 */
export async function readPdf(
  bytes: ArrayBuffer,
  room: number,
  onPage: (page: number, of: number) => void,
): Promise<WorksheetPage[]> {
  const files = new URL(__PDF_READER_FILES__, location.origin).href
  const task = getDocument({
    data: bytes,
    standardFontDataUrl: files,
    wasmUrl: files,
    // WebAssembly would need a weaker security policy.
    useWasm: false,
    // Draws letters as shapes, so a PDF's typefaces are never loaded into the app's own page.
    disableFontFace: true,
    disableWorkerRendering: true,
    enableXfa: false,
  })
  try {
    const document = await task.promise
    if (document.numPages > room) {
      throw new ImportError(
        `This PDF has ${document.numPages} pages, and there’s room for ${room}. Save just the pages you need as a new PDF, then open that.`,
      )
    }
    const pages: WorksheetPage[] = []
    for (let number = 1; number <= document.numPages; number++) {
      onPage(number, document.numPages)
      const page = await document.getPage(number)
      const natural = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: LONGEST_SIDE / Math.max(natural.width, natural.height) })
      const { canvas } = makeCanvas(viewport.width, viewport.height)
      await page.render({ canvas, viewport, annotationMode: AnnotationMode.ENABLE }).promise
      page.cleanup()
      pages.push(await savePage(canvas))
    }
    return pages
  } catch (cause) {
    if (cause instanceof PasswordException) {
      throw new ImportError(
        'This PDF is locked with a password. Open it in your PDF app, print it to a new PDF, then choose that one.',
        { cause },
      )
    }
    throw cause
  } finally {
    await task.destroy()
  }
}
