import { crc32, deflateSync, inflateSync } from 'node:zlib'

/**
 * Takes a PNG apart, checks every piece, and builds a new file from only what's
 * needed to draw it. Comments, extra data, anything after the end and any oddity
 * that could trip a browser's image reader are left behind or refused.
 *
 * This does more than a virus scan would, because it doesn't have to recognise an attack.
 */

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
/** The largest side to accept. A small file can otherwise unpack into gigabytes. */
const LONGEST_SIDE = 1_000

/** Each PNG colour type: how many values make a pixel, and the bit depths allowed. */
const COLOUR_TYPES: Record<number, { channels: number; depths: number[] }> = {
  0: { channels: 1, depths: [1, 2, 4, 8, 16] }, // grey
  2: { channels: 3, depths: [8, 16] }, // colour
  3: { channels: 1, depths: [1, 2, 4, 8] }, // numbered colours from a palette
  4: { channels: 2, depths: [8, 16] }, // grey, see-through
  6: { channels: 4, depths: [8, 16] }, // colour, see-through
}

function must(condition: unknown, problem: string): asserts condition {
  if (!condition) throw new Error(`Refused: ${problem}`)
}

export function cleanPng(file: Buffer): Buffer {
  must(file.subarray(0, 8).equals(SIGNATURE), 'it is not a PNG')
  const chunks = readChunks(file)

  const header = chunks[0]
  must(header?.type === 'IHDR' && header.data.length === 13, 'its header is damaged')
  const width = header.data.readUInt32BE(0)
  const height = header.data.readUInt32BE(4)
  const [depth, colourType, compression, filter, interlace] = header.data.subarray(8)
  must(width > 0 && height > 0 && width <= LONGEST_SIDE && height <= LONGEST_SIDE, `it is ${width} by ${height}`)
  const colour = COLOUR_TYPES[colourType!]
  must(colour?.depths.includes(depth!), 'its colours are described wrongly')
  must(compression === 0 && filter === 0 && interlace === 0, 'it is packed in an unexpected way')

  const only = (type: string) => {
    const found = chunks.filter((chunk) => chunk.type === type)
    must(found.length <= 1, `it has more than one ${type}`)
    return found[0]?.data
  }
  let palette = only('PLTE')
  let clear = only('tRNS')
  if (colourType === 3) {
    const most = 2 ** depth!
    must(palette && palette.length > 0 && palette.length % 3 === 0 && palette.length <= most * 3, 'its palette is damaged')
    must(!clear || clear.length <= palette.length / 3, 'its see-through colours are damaged')
    // Filled out, so no pixel can point past the end of the palette.
    palette = Buffer.concat([palette, Buffer.alloc(most * 3 - palette.length)])
  } else {
    palette = undefined
    if (colourType === 4 || colourType === 6) clear = undefined
    must(!clear || clear.length === colour!.channels * 2, 'its see-through colour is damaged')
  }

  const rowLength = 1 + Math.ceil((width * colour!.channels * depth!) / 8)
  const size = rowLength * height
  const packed = Buffer.concat(chunks.filter((chunk) => chunk.type === 'IDAT').map((chunk) => chunk.data))
  let pixels: Buffer
  try {
    pixels = inflateSync(packed, { maxOutputLength: size })
  } catch {
    throw new Error('Refused: its pixels are damaged, or there are too many')
  }
  must(pixels.length === size, 'some of its pixels are missing')
  for (let row = 0; row < height; row++) must(pixels[row * rowLength]! <= 4, 'its pixels are damaged')

  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header.data),
    ...(palette ? [chunk('PLTE', palette)] : []),
    ...(clear ? [chunk('tRNS', clear)] : []),
    chunk('IDAT', deflateSync(pixels, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function readChunks(file: Buffer) {
  const chunks: { type: string; data: Buffer }[] = []
  let at = 8
  while (chunks.at(-1)?.type !== 'IEND') {
    must(at + 12 <= file.length, 'it is cut short')
    const length = file.readUInt32BE(at)
    must(at + 12 + length <= file.length, 'it is cut short')
    const body = file.subarray(at + 4, at + 8 + length)
    must(crc32(body) === file.readUInt32BE(at + 8 + length), 'part of it is damaged')
    chunks.push({ type: body.toString('latin1', 0, 4), data: body.subarray(4) })
    at += 12 + length
  }
  return chunks
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  const [length, check] = [Buffer.alloc(4), Buffer.alloc(4)]
  length.writeUInt32BE(data.length)
  check.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, check])
}
