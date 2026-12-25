import { drawPicture, loadPicture, startPage } from '../../print/draw.ts'
import { makePdf, pdfName, type PdfPage } from '../../print/pdf.ts'
import { drawMark, loadFont } from './look.ts'
import type { Look, Mark, WorksheetPage } from './model.ts'
import { releaseCanvas, toJpeg } from './pageImage.ts'
import { placeOnA4 } from './paper.ts'

const DOTS_PER_MM = 300 / 25.4

/** Pages can stand up or lie down in the same file, so each one is drawn on its own paper. */
export async function worksheetPdf(title: string, pages: WorksheetPage[], marks: Mark[], look: Look): Promise<File> {
  await loadFont(look.font, marks)
  const canvas = document.createElement('canvas')
  const ready: PdfPage[] = []
  for (const [index, page] of pages.entries()) {
    const { paper, ...at } = placeOnA4(page)
    const pen = startPage(canvas, paper, DOTS_PER_MM)
    const picture = await loadPicture(page.image)
    if (!picture) throw new Error('The picture of this page is missing.')
    drawPicture(pen, picture, at)
    picture.close()
    pen.beginPath()
    pen.rect(at.x, at.y, at.width, at.height)
    pen.clip()
    for (const mark of marks.filter((each) => each.page === index)) {
      drawMark(pen, mark.symbol, look, at.x + mark.x * at.width, at.y + mark.y * at.height, mark.size * at.width)
    }
    const jpeg = new Uint8Array(await (await toJpeg(canvas)).arrayBuffer())
    ready.push({ jpeg, pixels: { width: canvas.width, height: canvas.height }, paper })
  }
  releaseCanvas(canvas)
  const pdf = makePdf(ready)
  return new File([pdf], pdfName(title), { type: pdf.type })
}
