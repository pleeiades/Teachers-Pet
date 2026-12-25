import { CREDIT, FONT, LINE_HEIGHT, bold, drawPicture, fitText, loadPicture, pagesToPdf, type Box, type Pen } from '../../print/draw.ts'
import { A4 } from '../../print/pdf.ts'
import type { PrintChoices, TopicWord } from './model.ts'
import { CARDS_PER_PAGE, MOST, type Card, type SheetPage } from './sheets.ts'
import { drawShape } from './shapes.ts'
import { GAP } from './words.ts'

/** Everything here is in millimetres, on A4 standing up. */
export const PAPER = { width: A4.short, height: A4.long }
const EDGE = 10
const LEFT = 15
const RIGHT = PAPER.width - LEFT
const WIDTH = RIGHT - LEFT
/** Where a worksheet's exercises start and stop. */
const TOP = 44
const BOTTOM = 277
const GREY = '#8a8a8a'

const HANDWRITING = '"Edu QLD Beginner"'
const handwriting = (size: number) => `500 ${size}px ${HANDWRITING}, ${FONT}`

export interface Look {
  title: string
  lettering: PrintChoices['lettering']
  /** Opened pictures by their asset ID. */
  pictures: ReadonlyMap<string, ImageBitmap>
}

/** Gets the pictures and the handwriting ready, so nothing prints as a gap. */
export async function getReady(words: TopicWord[]): Promise<Look['pictures']> {
  const ids = [...new Set(words.flatMap((entry) => entry.image ?? []))]
  const [opened] = await Promise.all([
    Promise.all(ids.map(async (id) => [id, await loadPicture(id)] as const)),
    // Without it, the words are drawn in Arial.
    document.fonts.load(handwriting(10)).catch(() => undefined),
  ])
  return new Map(opened.flatMap(([id, picture]) => (picture ? [[id, picture] as const] : [])))
}

export async function topicPdf(fileTitle: string, pages: SheetPage[], words: TopicWord[], look: Omit<Look, 'pictures'>) {
  const pictures = await getReady(words)
  try {
    return await pagesToPdf(
      fileTitle,
      PAPER,
      pages.map((page) => (pen) => drawPage(pen, page, { ...look, pictures })),
    )
  } finally {
    pictures.forEach((picture) => picture.close())
  }
}

export function drawPage(pen: Pen, page: SheetPage, look: Look): void {
  if (page.credit) {
    pen.font = `2.6px ${FONT}`
    pen.fillText(CREDIT, PAPER.width / 2, PAPER.height - 8, WIDTH)
  }
  if (page.kind === 'cards') return drawCards(pen, page, look)
  if (page.kind === 'wall') return drawWall(pen, page.words, look)

  drawHeading(pen, page.kind, look)
  if (page.kind === 'match') drawMatch(pen, page, look)
  else if (page.kind === 'trace') drawTrace(pen, page.words, look)
  else if (page.kind === 'write') drawWrite(pen, page, look)
  else if (page.kind === 'gaps') drawGaps(pen, page, look)
  else drawOwn(pen, page.words, look)
}

const lettering = (look: Look) => (look.lettering === 'handwriting' ? handwriting : bold)

/** Words centred in a box, over as many lines as they were fitted to. */
function centre(pen: Pen, text: { size: number; lines: string[] }, box: Box, font: (size: number) => string) {
  pen.font = font(text.size)
  const height = text.size * LINE_HEIGHT
  const top = box.y + (box.height - height * text.lines.length) / 2
  text.lines.forEach((line, i) => pen.fillText(line, box.x + box.width / 2, top + (i + 0.5) * height, box.width))
}

/** The largest size every word fits at, so no word looks more important than another. */
function sharedSize(pen: Pen, words: string[], room: { width: number; height: number }, largest: number, look: Look) {
  return Math.min(...words.map((word) => fitText(pen, word, room, largest, 2, lettering(look)).size))
}

function picture(pen: Pen, id: string | null, box: Box, look: Look) {
  const found = id && look.pictures.get(id)
  if (found) drawPicture(pen, found, box)
}

function line(pen: Pen, x1: number, x2: number, y: number, width = 0.35, colour = 'black', dash: number[] = []) {
  pen.save()
  pen.strokeStyle = colour
  pen.lineWidth = width
  pen.setLineDash(dash)
  pen.beginPath()
  pen.moveTo(x1, y)
  pen.lineTo(x2, y)
  pen.stroke()
  pen.restore()
}

/** Cards and strips share edges, so one cut separates two. */
function cutLines(pen: Pen, box: Box) {
  pen.save()
  pen.strokeStyle = GREY
  pen.lineWidth = 0.25
  pen.setLineDash([2, 2])
  pen.strokeRect(box.x, box.y, box.width, box.height)
  pen.restore()
}

function drawCards(pen: Pen, page: Extract<SheetPage, { kind: 'cards' }>, look: Look) {
  const rows = CARDS_PER_PAGE[page.size] / 2
  const width = (PAPER.width - EDGE * 2) / 2
  const height = (PAPER.height - EDGE * 2 - 4) / rows
  const pad = 6
  const inside = { width: width - pad * 2, height: height - pad * 2 }
  const together = page.cards.some((card) => card.word && card.image)
  const wordRoom = { width: inside.width, height: together ? inside.height * 0.3 : inside.height }
  const words = page.cards.flatMap((card) => card.word ?? [])
  const size = sharedSize(pen, words, wordRoom, page.size === 'large' ? 17 : 13, look)
  const font = lettering(look)

  page.cards.forEach((card: Card, i) => {
    const box = { x: EDGE + (i % 2) * width, y: EDGE + Math.floor(i / 2) * height, width, height }
    cutLines(pen, box)
    const room = { x: box.x + pad, y: box.y + pad, ...inside }
    if (!card.word) return picture(pen, card.image, room, look)
    const text = fitText(pen, card.word, wordRoom, size, 2, font)
    if (!card.image) return centre(pen, text, room, font)
    const strip = Math.max(text.lines.length * size * LINE_HEIGHT, size * 1.3)
    picture(pen, card.image, { ...room, height: room.height - strip - 3 }, look)
    centre(pen, text, { ...room, y: room.y + room.height - strip, height: strip }, font)
  })
}

function drawWall(pen: Pen, words: TopicWord[], look: Look) {
  const height = (PAPER.height - EDGE * 2 - 4) / MOST.wall
  const font = lettering(look)
  words.forEach((entry, i) => {
    const box = { x: EDGE, y: EDGE + i * height, width: PAPER.width - EDGE * 2, height }
    cutLines(pen, box)
    const side = entry.image ? height - 10 : 0
    picture(pen, entry.image, { x: box.x + 6, y: box.y + 5, width: side, height: side }, look)
    const room = { x: box.x + side + 12, y: box.y + 5, width: box.width - side - 20, height: height - 10 }
    // Each as big as it can be, to be read from the back of the room.
    centre(pen, fitText(pen, entry.word, room, 32, 4, font), room, font)
  })
}

const INSTRUCTIONS = {
  match: 'Draw a line from each picture to its word.',
  trace: 'Trace each word. Then write it yourself.',
  write: 'Write the word for each picture. Use the word box.',
  gaps: 'Finish each sentence. Use the word box.',
  own: 'Write your own sentence with each word.',
}

function drawHeading(pen: Pen, kind: keyof typeof INSTRUCTIONS, look: Look) {
  pen.textAlign = 'left'
  const title = fitText(pen, look.title, { width: 98, height: 17 }, 7, 3.4)
  pen.font = bold(title.size)
  title.lines.forEach((text, i) => pen.fillText(text, LEFT, 18 + i * title.size * LINE_HEIGHT, 98))
  pen.font = `5px ${FONT}`
  pen.fillText('Name', 118, 18)
  line(pen, 133, RIGHT, 20.5)
  pen.fillText(INSTRUCTIONS[kind], LEFT, 36, WIDTH)
  pen.textAlign = 'center'
  drawShape(pen, kind === 'gaps' || kind === 'own' ? 'sentences' : kind, RIGHT - 5, PAPER.height - 13, 5)
}

function drawMatch(pen: Pen, { words, order }: Extract<SheetPage, { kind: 'match' }>, look: Look) {
  const height = Math.min(48, (BOTTOM - TOP) / words.length)
  const side = Math.min(height - 5, 42)
  const room = { width: 66, height: height * 0.7 }
  const size = sharedSize(pen, order, room, 11, look)
  const font = lettering(look)
  const dot = (x: number, y: number) => {
    pen.beginPath()
    pen.arc(x, y, 1.3, 0, Math.PI * 2)
    pen.fill()
  }
  words.forEach((entry, i) => {
    const y = TOP + i * height
    picture(pen, entry.image, { x: LEFT, y: y + (height - side) / 2, width: side, height: side }, look)
    dot(LEFT + side + 7, y + height / 2)
    dot(RIGHT - room.width - 7, y + height / 2)
    const box = { x: RIGHT - room.width, y, width: room.width, height }
    centre(pen, fitText(pen, order[i]!, room, size, 2, font), box, font)
  })
}

function drawTrace(pen: Pen, words: TopicWord[], look: Look) {
  const height = Math.min(39, (BOTTOM - TOP) / words.length)
  const side = Math.min(height - 6, 30)
  const wordLeft = LEFT + side + 6
  const half = (RIGHT - wordLeft - 6) / 2
  // Always the Queensland handwriting, because that's what students are learning to form.
  let size = 17
  const widest = () => {
    pen.font = handwriting(size)
    return Math.max(...words.map((entry) => pen.measureText(entry.word).width))
  }
  while (size > 3 && widest() > half - 4) size *= 0.95
  const above = (letter: string) => pen.measureText(letter).actualBoundingBoxAscent
  pen.save()
  pen.textAlign = 'left'
  pen.textBaseline = 'alphabetic'
  pen.font = handwriting(size)
  const [tall, small] = [above('l'), above('x')]
  const tail = pen.measureText('g').actualBoundingBoxDescent

  words.forEach((entry, i) => {
    const y = TOP + i * height
    picture(pen, entry.image, { x: LEFT, y: y + (height - side) / 2, width: side, height: side }, look)
    const base = y + height / 2 + (tall - tail) / 2
    for (const x of [wordLeft, wordLeft + half + 6]) {
      line(pen, x, x + half, base - tall, 0.2, GREY)
      line(pen, x, x + half, base - small, 0.2, GREY, [1.5, 1.5])
      line(pen, x, x + half, base, 0.4)
      line(pen, x, x + half, base + tail, 0.2, GREY)
    }
    // Pale enough to write over, dark enough to survive a photocopier.
    pen.fillStyle = '#a3a3a3'
    pen.fillText(entry.word, wordLeft + 2, base)
    pen.fillStyle = 'black'
  })
  pen.restore()
}

/** The words to choose from, in a frame. Returns where the exercises can start. */
function drawWordBox(pen: Pen, words: string[], look: Look): number {
  const font = lettering(look)
  const [space, pad] = [10, 4]
  let size = 7
  let rows: string[][] = []
  for (; size > 3; size *= 0.94) {
    pen.font = font(size)
    rows = [[]]
    let used = 0
    for (const word of words) {
      const width = pen.measureText(word).width
      if (used > 0 && used + space + width > WIDTH - pad * 2) {
        rows.push([])
        used = 0
      }
      rows.at(-1)!.push(word)
      used += (used > 0 ? space : 0) + width
    }
    if (rows.length <= 2) break
  }
  const rowHeight = size * 1.6
  const height = rows.length * rowHeight + pad
  pen.lineWidth = 0.4
  pen.strokeRect(LEFT, TOP, WIDTH, height)
  rows.forEach((row, i) => {
    const total = row.reduce((sum, word) => sum + pen.measureText(word).width, 0) + space * (row.length - 1)
    let x = PAPER.width / 2 - total / 2
    for (const word of row) {
      const width = pen.measureText(word).width
      pen.fillText(word, x + width / 2, TOP + pad / 2 + (i + 0.5) * rowHeight)
      x += width + space
    }
  })
  return TOP + height + 6
}

function drawWrite(pen: Pen, { words, box }: Extract<SheetPage, { kind: 'write' }>, look: Look) {
  const top = drawWordBox(pen, box, look)
  const rows = Math.ceil(words.length / 2)
  const height = Math.min(68, (BOTTOM - top) / rows)
  const width = (WIDTH - 12) / 2
  words.forEach((entry, i) => {
    const x = LEFT + (i % 2) * (width + 12)
    const y = top + Math.floor(i / 2) * height
    picture(pen, entry.image, { x, y, width, height: height - 18 }, look)
    line(pen, x, x + width, y + height - 5)
  })
}

const GAP_WIDTH = 50

function drawGaps(pen: Pen, page: Extract<SheetPage, { kind: 'gaps' }>, look: Look) {
  const top = drawWordBox(pen, page.box, look)
  const height = Math.min(48, (BOTTOM - top) / page.sentences.length)
  const indent = 10
  const measure = (text: string) =>
    text.split(GAP).reduce((sum, part) => sum + pen.measureText(part).width, 0) + (text.split(GAP).length - 1) * GAP_WIDTH

  const layOut = (sentence: string, size: number) => {
    pen.font = `${size}px ${FONT}`
    const lines: string[] = []
    for (const token of sentence.trim().split(/\s+/)) {
      const joined = lines.length ? `${lines.at(-1)} ${token}` : token
      if (lines.length && measure(joined) <= WIDTH - indent) lines[lines.length - 1] = joined
      else lines.push(token)
    }
    return lines
  }
  // Room between lines to write in, and one size for the whole page.
  const spacing = 2
  let size = 7.5
  while (size > 3 && page.sentences.some((text) => layOut(text, size).length * size * spacing > height - 3)) size *= 0.95

  pen.save()
  pen.textAlign = 'left'
  pen.textBaseline = 'alphabetic'
  page.sentences.forEach((sentence, i) => {
    const y = top + i * height
    layOut(sentence, size).forEach((text, row) => {
      const base = y + (row + 1) * size * spacing - size * 0.5
      if (row === 0) pen.fillText(`${page.first + i}.`, LEFT, base)
      let x = LEFT + indent
      text.split(GAP).forEach((part, at) => {
        if (at > 0) {
          line(pen, x, x + GAP_WIDTH - 1, base + 0.8)
          x += GAP_WIDTH
        }
        pen.fillText(part, x, base)
        x += pen.measureText(part).width
      })
    })
  })
  pen.restore()
}

function drawOwn(pen: Pen, words: TopicWord[], look: Look) {
  const height = Math.min(58, (BOTTOM - TOP) / words.length)
  const font = lettering(look)
  words.forEach((entry, i) => {
    const y = TOP + i * height
    const side = entry.image ? 18 : 0
    picture(pen, entry.image, { x: LEFT, y, width: side, height: side }, look)
    const room = { width: WIDTH - side - 5, height: 16 }
    const text = fitText(pen, entry.word, room, 9, 3, font)
    pen.textAlign = 'left'
    pen.font = font(text.size)
    const rowHeight = text.size * LINE_HEIGHT
    text.lines.forEach((part, row) =>
      pen.fillText(part, LEFT + (side && side + 5), y + 9 + (row - (text.lines.length - 1) / 2) * rowHeight, room.width),
    )
    pen.textAlign = 'center'
    line(pen, LEFT, RIGHT, y + 32)
    line(pen, LEFT, RIGHT, y + 46)
  })
}
