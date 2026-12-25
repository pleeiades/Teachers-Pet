/**
 * Writes a PDF where each page is one full-page JPEG. It is our own short code
 * because PDF packages are large, and any package could read saved work.
 * Drawing pages as pictures also means every script and typeface prints correctly.
 */

/** A4 in millimetres, standing up. */
export const A4 = { short: 210, long: 297 } as const
const POINTS_PER_MM = 72 / 25.4

export interface PdfPage {
  jpeg: Uint8Array
  /** Size of the JPEG in pixels. */
  pixels: { width: number; height: number }
  /** Size on paper in millimetres. */
  paper: { width: number; height: number }
}

export function makePdf(pages: PdfPage[]): Blob {
  const parts: Uint8Array<ArrayBuffer>[] = []
  const offsets: number[] = []
  let length = 0
  const add = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? new TextEncoder().encode(part) : new Uint8Array(part)
    parts.push(bytes)
    length += bytes.length
  }
  const object = (body: () => void) => {
    offsets.push(length)
    add(`${offsets.length} 0 obj\n`)
    body()
    add('\nendobj\n')
  }

  // Objects 1 and 2 are the catalogue and page list. Each page then takes three.
  const pageObject = (i: number) => 3 + i * 3
  add('%PDF-1.4\n')
  add(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])) // Marks the file as binary.
  object(() => add('<< /Type /Catalog /Pages 2 0 R >>'))
  object(() => {
    const kids = pages.map((_, i) => `${pageObject(i)} 0 R`).join(' ')
    add(`<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`)
  })
  pages.forEach(({ jpeg, pixels, paper }, i) => {
    const width = (paper.width * POINTS_PER_MM).toFixed(2)
    const height = (paper.height * POINTS_PER_MM).toFixed(2)
    const at = pageObject(i)
    object(() =>
      add(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] ` +
          `/Resources << /XObject << /Page ${at + 2} 0 R >> >> /Contents ${at + 1} 0 R >>`,
      ),
    )
    const draw = `q ${width} 0 0 ${height} 0 0 cm /Page Do Q`
    object(() => add(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`))
    object(() => {
      add(
        `<< /Type /XObject /Subtype /Image /Width ${pixels.width} /Height ${pixels.height} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      )
      add(jpeg)
      add('\nendstream')
    })
  })

  const table = length
  add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`)
  for (const offset of offsets) add(`${String(offset).padStart(10, '0')} 00000 n \n`)
  add(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}

/** A file name from a title, without the characters Windows and iPads refuse. */
export function pdfName(title: string): string {
  // eslint-disable-next-line no-control-regex
  const safe = title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '')
  return `${safe.slice(0, 100) || 'Teacher’s Pet'}.pdf`
}
