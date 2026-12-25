import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { describeGraph } from './describe.ts'
import { fullDay, today } from './days.ts'
import { Graph } from './Graph.tsx'
import type { GraphData } from './model.ts'

/** A4 on its side, in the 96-per-inch units the graph is drawn in. */
const PAGE = { width: 1123, height: 794 }
const MARGIN = 48
/** Prints at about 290 dots per inch, and stays under the size iPads can draw. */
const SHARPNESS = 3

interface Details {
  name: string
  title: string
  data: GraphData
}

/** The page is drawn as a picture, so any name prints correctly, whatever its letters. */
export async function graphPdf(details: Details): Promise<File> {
  const canvas = document.createElement('canvas')
  canvas.width = PAGE.width * SHARPNESS
  canvas.height = PAGE.height * SHARPNESS
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser could not draw the page.')
  context.scale(SHARPNESS, SHARPNESS)
  await drawPage(context, details)
  const jpeg = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The page is empty.'))), 'image/jpeg', 0.92),
  )
  const bytes = new Uint8Array(await jpeg.arrayBuffer())
  const pdf = wrapJpeg(bytes, canvas.width, canvas.height)
  return new File([pdf], fileName(details), { type: 'application/pdf' })
}

async function drawPage(context: CanvasRenderingContext2D, { name, title, data }: Details) {
  const width = PAGE.width - MARGIN * 2
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, PAGE.width, PAGE.height)

  context.fillStyle = '#17263a'
  context.font = 'bold 28px Arial, Helvetica, sans-serif'
  context.fillText(name, MARGIN, MARGIN + 24, width)
  context.font = '18px Arial, Helvetica, sans-serif'
  const subtitle = [...new Set([title, data.measure, data.group].filter(Boolean))].join('  |  ')
  context.fillText(subtitle, MARGIN, MARGIN + 54, width)

  const height = PAGE.height - MARGIN * 2 - 110
  context.drawImage(await graphImage(name, data, width, height), MARGIN, MARGIN + 80, width, height)

  context.fillStyle = '#4c5b6d'
  context.font = '13px Arial, Helvetica, sans-serif'
  context.fillText('SENSITIVE: student record. Share it only with people who need it.', MARGIN, PAGE.height - MARGIN)
  context.textAlign = 'right'
  context.fillText(`Made with Teacher’s Pet, ${fullDay(today())}`, PAGE.width - MARGIN, PAGE.height - MARGIN)
}

async function graphImage(name: string, data: GraphData, width: number, height: number) {
  const holder = document.createElement('div')
  const root = createRoot(holder)
  flushSync(() => root.render(createElement(Graph, { data, width, height, description: describeGraph(name, data) })))
  const svg = holder.querySelector('svg')!
  // Some browsers draw at this size and then stretch, which would blur the print.
  svg.setAttribute('width', String(width * SHARPNESS))
  svg.setAttribute('height', String(height * SHARPNESS))
  const markup = new XMLSerializer().serializeToString(svg)
  root.unmount()

  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function fileName({ name, data }: Pick<Details, 'name' | 'data'>): string {
  const safe = `${name}, ${data.measure}`.replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim()
  return `${safe.slice(0, 120)}.pdf`
}

/** The smallest PDF that holds one landscape A4 page with one picture filling it. */
export function wrapJpeg(jpeg: Uint8Array<ArrayBuffer>, width: number, height: number): Blob {
  const [pageWidth, pageHeight] = [841.89, 595.28]
  const draw = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Page Do Q`
  const objects: BlobPart[][] = [
    ['<< /Type /Catalog /Pages 2 0 R >>'],
    ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'],
    [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents 4 0 R ` +
        '/Resources << /XObject << /Page 5 0 R >> >> >>',
    ],
    [`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`],
    [
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB ` +
        `/BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      jpeg,
      '\nendstream',
    ],
  ]
  // Everything but the picture is ASCII, so characters and bytes are the same count.
  const size = (part: BlobPart) => (typeof part === 'string' ? part.length : (part as Uint8Array).length)
  const parts: BlobPart[] = ['%PDF-1.4\n']
  let at = size(parts[0]!)
  const add = (part: BlobPart) => {
    parts.push(part)
    at += size(part)
  }
  const offsets = objects.map((body, i) => {
    const offset = at
    add(`${i + 1} 0 obj\n`)
    body.forEach(add)
    add('\nendobj\n')
    return offset
  })
  const table = at
  add(
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
      offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('') +
      `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`,
  )
  return new Blob(parts, { type: 'application/pdf' })
}
