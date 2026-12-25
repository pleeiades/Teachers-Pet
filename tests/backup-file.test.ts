import { beforeAll, describe, expect, it } from 'vitest'
import { pack, unpack, type BackupContents } from '../src/backup/contents.ts'
import { ITERATIONS, checkHeader, makeBackupKey, open, seal, type BackupKey } from '../src/backup/format.ts'
import { suggestWords } from '../src/backup/words.ts'
import { WORDS } from '../src/backup/wordlist.ts'
import { sampleContents } from './sample.ts'

const secret = 'maple rocket tidy lantern'
let contents: BackupContents
let key: BackupKey
let file: Blob

beforeAll(async () => {
  contents = await sampleContents()
  key = await makeBackupKey(secret)
  file = await seal(pack(contents), key)
})

/** Copies the file with some bytes changed. */
async function altered(change: (bytes: Uint8Array) => void): Promise<Blob> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  change(bytes)
  return new Blob([bytes])
}

/** Packs contents whose manifest has been tampered with before locking. */
function packAltered(change: (manifest: ReturnType<typeof JSON.parse>) => void): ArrayBuffer {
  const packed = pack(contents)
  const length = new DataView(packed.buffer).getUint32(0)
  const manifest = JSON.parse(new TextDecoder().decode(packed.subarray(4, 4 + length)))
  change(manifest)
  const json = new TextEncoder().encode(JSON.stringify(manifest))
  const out = new Uint8Array(4 + json.length + packed.length - 4 - length)
  new DataView(out.buffer).setUint32(0, json.length)
  out.set(json, 4)
  out.set(packed.subarray(4 + length), 4 + json.length)
  return out.buffer
}

describe('the locked file', () => {
  it('gives back exactly what went in', async () => {
    expect(await unpack(await open(file, secret))).toEqual(contents)
  })

  it('ignores capitals and extra spaces in the words', async () => {
    await expect(open(file, '  Maple rocket  TIDY lantern ')).resolves.toBeDefined()
  })

  it('shows none of its contents', async () => {
    const raw = new TextDecoder('latin1').decode(await file.arrayBuffer())
    expect(raw).not.toContain('Sample Student')
    expect(raw).not.toContain('Weather')
  })

  it('uses fresh randomness each time, even with the same key', async () => {
    const again = await seal(pack(contents), key)
    expect(await again.slice(41, 73).text()).not.toBe(await file.slice(41, 73).text())
  })

  it('keeps a key that cannot be read back out', async () => {
    await expect(crypto.subtle.exportKey('raw', key.key)).rejects.toThrow()
  })

  it('refuses wrong words', async () => {
    await expect(open(file, 'maple rocket tidy lamp')).rejects.toMatchObject({ problem: 'wrong-words' })
  })

  it('refuses a file altered in its contents or its header', async () => {
    const body = await altered((b) => (b[b.length - 40]! ^= 1))
    const header = await altered((b) => (b[30]! ^= 1))
    await expect(open(body, secret)).rejects.toMatchObject({ problem: 'wrong-words' })
    await expect(open(header, secret)).rejects.toMatchObject({ problem: 'wrong-words' })
  })

  it('spots the wrong kind of file before asking for words', async () => {
    await expect(checkHeader(new Blob(['%PDF-1.7 and so on, for more than forty-one bytes']))).rejects.toMatchObject({
      problem: 'not-a-backup',
    })
    await expect(checkHeader(new Blob([]))).rejects.toMatchObject({ problem: 'not-a-backup' })
    await expect(checkHeader(await altered((b) => (b[8] = 2)))).rejects.toMatchObject({ problem: 'newer-version' })
  })

  it('refuses a weakened or absurdly slow key setting', async () => {
    const withIterations = (n: number) => altered((b) => new DataView(b.buffer).setUint32(9, n))
    await expect(checkHeader(await withIterations(ITERATIONS - 1))).rejects.toMatchObject({ problem: 'damaged' })
    await expect(checkHeader(await withIterations(4_000_000_000))).rejects.toMatchObject({ problem: 'damaged' })
  })
})

describe('checking what is inside', () => {
  const cases: [string, (m: ReturnType<typeof JSON.parse>) => void][] = [
    ['an unknown field', (m) => (m.items[0].data.script = 'x')],
    ['an unknown kind of work', (m) => (m.items[0].kind = 'spell')],
    ['a board whose cells do not fill the grid', (m) => m.items[0].data.cells.pop()],
    ['a mark on a page that does not exist', (m) => (m.items[1].data.marks[0].page = 3)],
    ['an ID that is not an ID', (m) => (m.items[0].id = '../boards')],
    ['two items with one ID', (m) => (m.items[1].id = m.items[0].id)],
    ['a missing picture', (m) => (m.items[0].data.cells[0].image = 'a'.repeat(64))],
    ['a missing student', (m) => (m.students = [])],
    ['a picture under the wrong ID', (m) => (m.assets[0].id = 'b'.repeat(64))],
    ['a picture labelled as another type', (m) => (m.assets[0].type = 'image/jpeg')],
    ['a picture that runs past the end', (m) => (m.assets.at(-1).length += 10)],
    ['bytes left over', (m) => (m.assets.at(-1).length -= 10)],
    ['a time that is not a number', (m) => (m.items[0].updatedAt = 'now')],
  ]
  it.each(cases)('refuses %s', async (_name, change) => {
    await expect(unpack(packAltered(change))).rejects.toMatchObject({ problem: 'damaged' })
  })

  it('says when the contents are from a newer version', async () => {
    await expect(unpack(packAltered((m) => (m.schema = 3)))).rejects.toMatchObject({ problem: 'newer-version' })
  })

  it('refuses contents that are empty or cut short', async () => {
    await expect(unpack(new ArrayBuffer(0))).rejects.toMatchObject({ problem: 'damaged' })
    await expect(unpack(pack(contents).slice(0, 200).buffer)).rejects.toMatchObject({ problem: 'damaged' })
  })
})

describe('secret words', () => {
  it('come from the full list and differ each time', () => {
    expect(new Set(WORDS).size).toBe(WORDS.length)
    expect(WORDS.length ** 5).toBeGreaterThan(2 ** 49.5) // Shortening the list weakens every backup.
    const words = suggestWords().split(' ')
    expect(words).toHaveLength(5)
    expect(words.every((word) => WORDS.includes(word))).toBe(true)
    expect(suggestWords()).not.toBe(suggestWords())
  })
})
