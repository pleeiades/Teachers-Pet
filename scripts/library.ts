/**
 * Copies ARASAAC's English picture set, so the app never has to contact ARASAAC.
 *
 *   npm run library:index          rebuild the search index in src/library
 *   npm run library                copy every approved picture into library/pictures
 *   npm run library -- 2517 3123   copy only these pictures
 *   npm run library:approve        copy pictures that are new to the index, and approve them
 *   npm run library:approve -- 2517   approve ARASAAC's changed version of a picture
 *
 * A picture is approved by recording the fingerprint of ARASAAC's file. Anything that
 * no longer matches is refused, so a break-in at ARASAAC can't swap a picture we use.
 * Each file is then rebuilt from its pixels. See clean-png.ts.
 *
 * Pictures already copied are skipped, so it can be stopped and run again.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PictureIndex } from '../src/library/search.ts'
import { cleanPng } from './clean-png.ts'

const ROOT = join(import.meta.dirname, '..')
const INDEX = join(ROOT, 'src/library/pictures.json')
/** Each line is a picture's number and the SHA-256 of the file ARASAAC sent. */
const FINGERPRINTS = join(ROOT, 'scripts/picture-fingerprints.txt')
const PICTURES = join(ROOT, 'library/pictures')
/** Few at a time, because ARASAAC is a free public service. */
const AT_ONCE = 4

const LARGEST_PICTURE = 2 * 1024 * 1024

/** Numbers become file names and addresses, so nothing else may get through. */
function pictureNumber(value: unknown): number {
  if (!Number.isSafeInteger(value) || Number(value) < 1) throw new Error(`${value} is not a picture number`)
  return Number(value)
}

const isText = (value: unknown): value is string => typeof value === 'string'

interface ArasaacPicture {
  _id: number
  keywords: { keyword?: string }[]
  tags: string[]
  sex: boolean
  violence: boolean
}

async function buildIndex() {
  const response = await fetch('https://api.arasaac.org/api/pictograms/all/en')
  if (!response.ok) throw new Error(`ARASAAC answered ${response.status}`)
  const all = (await response.json()) as ArasaacPicture[]
  const suitable = all.filter((picture) => !picture.sex && !picture.violence).sort((a, b) => a._id - b._id)

  const tags = [...new Set(suitable.flatMap((picture) => picture.tags.filter(isText)))].sort()
  const tagNumber = new Map(tags.map((tag, i) => [tag, i]))
  const pictures: PictureIndex['pictures'] = []
  for (const { _id, keywords, tags: own } of suitable) {
    const words = new Set(keywords.map(({ keyword }) => isText(keyword) && keyword.replace(/[|\s]+/g, ' ').trim()))
    const named = [...words].filter(Boolean).join('|')
    if (named) pictures.push([pictureNumber(_id), named, [...new Set(own.filter(isText))].map((tag) => tagNumber.get(tag)!)])
  }
  const credit =
    'Words and pictures by Sergio Palao for ARASAAC (https://arasaac.org), property of the Government of Aragón, CC BY-NC-SA'
  const index: PictureIndex = { credit, tags, pictures }
  // One picture to a line, so a later change can be reviewed.
  const lines = pictures.map((picture) => JSON.stringify(picture)).join(',\n')
  writeFileSync(
    INDEX,
    `{"credit":${JSON.stringify(index.credit)},\n"tags":${JSON.stringify(tags)},\n"pictures":[\n${lines}\n]}\n`,
  )
  console.log(`Indexed ${pictures.length} pictures. Left out ${all.length - pictures.length}.`)
}

type Fingerprints = Map<number, string>

function readFingerprints(): Fingerprints {
  if (!existsSync(FINGERPRINTS)) return new Map()
  const lines = readFileSync(FINGERPRINTS, 'utf8').trim().split('\n')
  return new Map(lines.map((line) => [pictureNumber(Number(line.split(' ')[0])), line.split(' ')[1]!]))
}

function writeFingerprints(approved: Fingerprints) {
  const lines = [...approved].sort(([a], [b]) => a - b).map(([id, fingerprint]) => `${id} ${fingerprint}\n`)
  writeFileSync(FINGERPRINTS, lines.join(''))
}

async function download(id: number): Promise<Buffer> {
  const url = `https://static.arasaac.org/pictograms/${id}/${id}_500.png`
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
      if (!response.ok) throw new Error(`answered ${response.status}`)
      const bytes = Buffer.from(await response.arrayBuffer())
      if (bytes.length > LARGEST_PICTURE) throw new Error('is too large')
      return bytes
    } catch (error) {
      if (attempt === 3) throw error
      await new Promise((resolve) => setTimeout(resolve, attempt * 2_000))
    }
  }
}

/** Nothing is written until the picture has matched its fingerprint and been rebuilt. */
async function copyPicture(id: number, approved: Fingerprints, approving: boolean) {
  const bytes = await download(id)
  const fingerprint = createHash('sha256').update(bytes).digest('hex')
  if (!approving && approved.get(id) !== fingerprint) {
    throw new Error('has changed at ARASAAC since it was approved. Look at it before approving the new one')
  }
  const clean = cleanPng(bytes)
  // Renamed once complete, so stopping part-way never leaves half a picture.
  const file = join(PICTURES, `${id}.png`)
  writeFileSync(`${file}.part`, clean)
  renameSync(`${file}.part`, file)
  approved.set(id, fingerprint)
}

async function copyPictures(only: number[], approving: boolean) {
  const { pictures } = JSON.parse(readFileSync(INDEX, 'utf8')) as PictureIndex
  mkdirSync(PICTURES, { recursive: true })
  const known = pictures.map(([id]) => pictureNumber(id))
  const approved = readFingerprints()
  const wanted = only.length > 0 ? known.filter((id) => only.includes(id)) : known
  // A changed picture is only approved when it's named, so it can't slip in with the new ones.
  const waiting = approving
    ? wanted.filter((id) => only.length > 0 || !approved.has(id))
    : wanted.filter((id) => approved.has(id) && !existsSync(join(PICTURES, `${id}.png`)))
  console.log(`${waiting.length} pictures to copy.`)
  const unapproved = wanted.filter((id) => !approved.has(id)).length
  if (!approving && unapproved > 0) console.log(`${unapproved} are new. Approve them with \`npm run library:approve\`.`)

  const failed: string[] = []
  let done = 0
  const worker = async () => {
    for (let id = waiting.shift(); id !== undefined; id = waiting.shift()) {
      try {
        await copyPicture(id, approved, approving)
      } catch (error) {
        failed.push(`${id}: ${error instanceof Error ? error.message : error}`)
      }
      if (++done % 250 === 0) {
        console.log(`${done} done`)
        if (approving) writeFingerprints(approved)
      }
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, worker))
  if (approving) writeFingerprints(approved)
  console.log(`Copied ${done - failed.length} pictures.`)
  if (failed.length > 0) {
    console.error(`These didn't copy. Run it again if the connection dropped.\n${failed.join('\n')}`)
    process.exitCode = 1
  }
}

const [command, ...rest] = process.argv.slice(2)
if (command === 'index') await buildIndex()
else if (command === 'pictures') await copyPictures(rest.map(Number), false)
else if (command === 'approve') await copyPictures(rest.map(Number), true)
else throw new Error('Use `npm run library`, `library:approve` or `library:index`.')
