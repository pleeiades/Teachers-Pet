import { CREDIT, FONT, drawPicture, loadPicture, startPage, type Pen, type Size } from '../../print/draw.ts'
import { makePdf, pdfName, type PdfPage } from '../../print/pdf.ts'
import { drawMark, heightOf, loadFont, needsCredit } from './look.ts'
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
    const here = marks.filter((each) => each.page === index)
    pen.save()
    pen.beginPath()
    pen.rect(at.x, at.y, at.width, at.height)
    pen.clip()
    const pictures = await openPictures(here)
    for (const mark of here) {
      const [x, y, height] = [at.x + mark.x * at.width, at.y + mark.y * at.height, heightOf(mark) * at.width]
      if (!mark.picture) drawMark(pen, mark.symbol, look, x, y, height)
      else {
        const placed = pictures.get(mark.picture.image)
        if (placed) drawPicture(pen, placed, { x: x - height / 2, y: y - height / 2, width: height, height })
      }
    }
    pictures.forEach((each) => each?.close())
    pen.restore()
    if (needsCredit(here)) drawCredit(pen, paper)
    const jpeg = new Uint8Array(await (await toJpeg(canvas)).arrayBuffer())
    ready.push({ jpeg, pixels: { width: canvas.width, height: canvas.height }, paper })
  }
  releaseCanvas(canvas)
  const pdf = makePdf(ready)
  return new File([pdf], pdfName(title), { type: pdf.type })
}

/** Opens each picture on a page once, however often it was placed. */
async function openPictures(marks: Mark[]): Promise<Map<string, ImageBitmap | null>> {
  const images = [...new Set(marks.flatMap((mark) => mark.picture?.image ?? []))]
  return new Map(await Promise.all(images.map(async (image) => [image, await loadPicture(image)] as const)))
}

/** Along the bottom of the paper, matching `.print-credit`. */
function drawCredit(pen: Pen, paper: Size) {
  pen.font = `2px ${FONT}`
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  const width = pen.measureText(CREDIT).width + 2
  pen.fillStyle = 'white'
  pen.fillRect((paper.width - width) / 2, paper.height - 7, width, 3)
  pen.fillStyle = '#444444'
  pen.fillText(CREDIT, paper.width / 2, paper.height - 5.5)
}
