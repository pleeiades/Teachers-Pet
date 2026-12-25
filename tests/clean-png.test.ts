import { crc32, deflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { cleanPng } from '../scripts/clean-png.ts'

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}

function header(width: number, height: number, depth: number, colourType: number, interlace = 0) {
  const data = Buffer.alloc(13)
  data.writeUInt32BE(width)
  data.writeUInt32BE(height, 4)
  data.set([depth, colourType, 0, 0, interlace], 8)
  return chunk('IHDR', data)
}

/** Two by two pixels, using two colours from a palette. */
const HEAD = header(2, 2, 8, 3)
const PALETTE = chunk('PLTE', Buffer.from([255, 0, 0, 0, 0, 255]))
const PIXELS = Buffer.from([0, 0, 1, 0, 1, 0])
const DATA = chunk('IDAT', deflateSync(PIXELS))
const END = chunk('IEND', Buffer.alloc(0))
const png = (...chunks: Buffer[]) => Buffer.concat([SIGNATURE, ...chunks])

describe('rebuilding a downloaded picture', () => {
  it('leaves out everything that is not needed to draw it', () => {
    const clean = cleanPng(
      Buffer.concat([
        png(HEAD, chunk('tEXt', Buffer.from('Comment\0<script>')), PALETTE, chunk('eXIf', Buffer.from('place')), DATA, END),
        Buffer.from('PK\x03\x04 a hidden zip'),
      ]),
    )
    const text = clean.toString('latin1')
    for (const hidden of ['script', 'tEXt', 'eXIf', 'place', 'hidden zip']) expect(text).not.toContain(hidden)
    expect(clean).toEqual(cleanPng(png(HEAD, PALETTE, DATA, END)))
    // Cleaning again changes nothing, so what it writes meets its own rules.
    expect(cleanPng(clean)).toEqual(clean)
  })

  it('fills out the palette, so no pixel can point past its end', () => {
    const clean = cleanPng(png(HEAD, PALETTE, DATA, END))
    expect(clean.readUInt32BE(clean.indexOf('PLTE') - 4)).toBe(256 * 3)
  })

  const damaged = Buffer.from(png(HEAD, PALETTE, DATA, END))
  damaged[damaged.length - 20]! ^= 1
  const cases: [string, Buffer][] = [
    ['another kind of file', Buffer.from('<svg onload="x"/> and some more text')],
    ['a file that is cut short', png(HEAD, PALETTE, DATA)],
    ['a damaged part', damaged],
    ['a missing palette', png(HEAD, DATA, END)],
    ['a palette that is too long', png(header(2, 2, 1, 3), chunk('PLTE', Buffer.alloc(9)), DATA, END)],
    ['two palettes', png(HEAD, PALETTE, PALETTE, DATA, END)],
    ['an enormous picture', png(header(100_000, 100_000, 8, 3), PALETTE, DATA, END)],
    ['an unknown colour type', png(header(2, 2, 8, 5), PALETTE, DATA, END)],
    ['too few pixels', png(header(2, 3, 8, 3), PALETTE, DATA, END)],
    ['more pixels than it says', png(HEAD, PALETTE, chunk('IDAT', deflateSync(Buffer.alloc(5_000_000))), END)],
    ['an unknown way of storing a row', png(HEAD, PALETTE, chunk('IDAT', deflateSync(Buffer.alloc(6, 9))), END)],
    ['no pixels', png(HEAD, PALETTE, END)],
  ]
  it.each(cases)('refuses %s', (_name, file) => {
    expect(() => cleanPng(file)).toThrow('Refused')
  })
})
