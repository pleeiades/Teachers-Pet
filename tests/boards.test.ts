import { describe, expect, it } from 'vitest'
import index from '../src/library/pictures.json'
import { readIndex, searchPictures, wordsWithPictures, type PictureIndex } from '../src/library/search.ts'
import { wrap } from '../src/print/draw.ts'
import { makePdf, pdfName } from '../src/print/pdf.ts'
import { MORE_WORDS } from '../src/speech/moreWords.ts'
import { findRecording, recordedWords, recordingName, spokenAs, wayFor } from '../src/speech/recordings.ts'
import { TWO_WAYS } from '../src/speech/twoWays.ts'
import { chooseVoice } from '../src/speech/voice.ts'
import { changeSquare, isBlank, newBoard, resizeBoard, swapSquares } from '../src/tools/boards/grid.ts'
import { boardModel, type BoardData } from '../src/tools/boards/model.ts'
import { layOut } from '../src/tools/boards/print.ts'

const words = (board: BoardData) => board.cells.map((square) => square.word)
const fill = (board: BoardData, ...entries: [number, string][]) =>
  entries.reduce((next, [at, word]) => changeSquare(next, at, { word }), board)

describe('the picture search', () => {
  const library = readIndex(index as unknown as PictureIndex)
  const names = (query: string) => searchPictures(library, query, 20).map((picture) => picture.name)

  it('puts exact names first, whatever the capitals or plural', () => {
    expect(names('dog')[0]).toBe('dog')
    expect(names(' Dogs ')[0]).toBe('dog')
    expect(names('rain')[0]).toBe('rain')
  })

  it('finds something for common classroom and Australian words', () => {
    const missing = [
      ...['toilet', 'help', 'more', 'stop', 'finished', 'happy', 'sad', 'lunch', 'hat', 'pencil', 'ten', 'I', 'mum'],
      ...['texta', 'togs', 'swimmers', 'icy pole', 'lolly', 'lollies', 'tuckshop', 'bubbler', 'capsicum', 'chook'],
      ...['footy', 'brekkie', 'arvo', 'mozzie', 'nan', 'nanna', 'pop', 'schoolbag', 'morning tea', 'lunchbox'],
    ].filter((word) => names(word).length === 0)
    expect(missing).toEqual([])
  })

  it('falls back to the main words of a phrase', () => {
    expect(names('my big dog')).toContain('dog')
    expect(names('?').length).toBeGreaterThan(0)
    expect(names('zzzz')).toEqual([])
    expect(names('  ')).toEqual([])
  })

  it('picks out the words in a sentence worth searching for', () => {
    const offered = (writing: string) => wordsWithPictures(library, writing, 5)
    expect(offered('On Tuesday at 10:30 we go to the library.')).toEqual(['Tuesday', 'go', 'library'])
    expect(offered('If the fire alarm rings, I can cover my ears.')).toContain('fire alarm')
    // A phrase never runs on past the end of a sentence.
    expect(offered('We saw a fire. Alarm bells rang.')).not.toContain('fire Alarm')
    expect(offered('I can do it.')).toEqual([])
    expect(offered('library '.repeat(9))).toEqual(['library'])
    expect(offered('dog cat hat sun rain wind')).toHaveLength(5)
  })

  it('gives every picture its own number and a name to search for', () => {
    expect(new Set(library.map((entry) => entry.id)).size).toBe(library.length)
    expect(library.every((entry) => entry.names.every(Boolean))).toBe(true)
  })
})

describe('changing a board', () => {
  it('keeps each word in its row and column when it can', () => {
    const board = fill(newBoard(2, 2), [0, 'a'], [3, 'd'])
    expect(words(resizeBoard(board, 3, 3)!)).toEqual(['a', '', '', '', 'd', '', '', '', ''])
  })

  it('closes up rather than cut a word off, and refuses when they cannot fit', () => {
    const board = fill(newBoard(2, 2), [0, 'a'], [1, 'b'], [3, 'd'])
    expect(words(resizeBoard(board, 4, 1)!)).toEqual(['a', 'b', 'd', ''])
    expect(resizeBoard(board, 2, 1)).toBeNull()
  })

  it('swaps two squares, and always makes a board that can be saved', () => {
    const board = swapSquares(fill(newBoard(2, 2), [0, 'a'], [1, 'b']), 0, 1)
    expect(words(board)).toEqual(['b', 'a', '', ''])
    expect(isBlank(board.cells[2]!)).toBe(true)
    expect(boardModel.check(resizeBoard(board, 8, 8), 'board').cells).toHaveLength(64)
  })
})

describe('printing', () => {
  it('fits every size of board inside one A4 page', () => {
    for (let rows = 1; rows <= 8; rows++) {
      for (let cols = 1; cols <= 8; cols++) {
        const { paper, squares } = layOut(rows, cols)
        expect([paper.width, paper.height].sort()).toEqual([210, 297])
        const last = squares.at(-1)!
        expect(squares).toHaveLength(rows * cols)
        expect(last.x + last.width).toBeLessThanOrEqual(paper.width - 9.99)
        expect(last.y + last.height).toBeLessThanOrEqual(paper.height - 9.99)
      }
    }
  })

  it('wraps between words only', () => {
    const measure = (line: string) => line.length
    expect(wrap('my turn now', 8, 2, measure)).toEqual(['my turn', 'now'])
    expect(wrap('my turn now', 8, 1, measure)).toBeNull()
    expect(wrap('caterpillar', 8, 3, measure)).toBeNull()
  })

  it('writes a PDF whose table points at each object', async () => {
    const page = {
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      pixels: { width: 1, height: 1 },
      paper: { width: 210, height: 297 },
    }
    const pdf = Buffer.from(await makePdf([page, page]).arrayBuffer()).toString('latin1')
    const offsets = [...pdf.matchAll(/^(\d{10}) 00000 n /gm)].map((match) => Number(match[1]))
    expect(offsets).toHaveLength(8)
    offsets.forEach((at, i) => expect(pdf.slice(at)).toMatch(new RegExp(`^${i + 1} 0 obj`)))
    expect(pdf.slice(Number(/startxref\n(\d+)/.exec(pdf)![1]))).toMatch(/^xref/)
  })

  it('names the file safely', () => {
    expect(pdfName('Maths: 1/2 "half"')).toBe('Maths 1 2 half.pdf')
    expect(pdfName('...')).toBe('Teacher’s Pet.pdf')
  })
})

describe('the voice', () => {
  const voice = (lang: string, localService = true) => ({ lang, localService, default: false }) as SpeechSynthesisVoice

  it('prefers an Australian voice stored on the device', () => {
    expect(chooseVoice([voice('en-US'), voice('en-GB'), voice('en_AU')])!.lang).toBe('en_AU')
  })

  it('never uses one that sends words away', () => {
    expect(chooseVoice([voice('en-AU', false), voice('en-US')])!.lang).toBe('en-US')
    expect(chooseVoice([voice('en-AU', false), voice('es-ES')])).toBeNull()
  })
})

describe('recorded words', () => {
  const words = recordedWords(index as unknown as PictureIndex)

  it('finds a word however it is typed, and leaves the rest to the device', async () => {
    const rain = await recordingName('rain')
    for (const typed of ['rain', ' Rain ', 'RAIN!']) expect(await findRecording(typed, null)).toBe(rain)
    expect(await findRecording('I don’t know.', null)).toBe(await recordingName("i don't know"))
    for (const typed of ['', '?', 'drizzlebop', 'my rain']) expect(await findRecording(typed, null)).toBeNull()
  })

  it('says "tear" to suit the picture', async () => {
    const [rip, cry] = TWO_WAYS.tear!
    expect(await findRecording('tear', 14252)).toBe(await recordingName('tear', cry))
    expect(await findRecording('Tear', 2545)).toBe(await recordingName('tear', rip))
    expect(await findRecording('tear', null)).toBe(await recordingName('tear', rip))
  })

  it('only ties a way of saying a word to a picture of that word', () => {
    const names = new Map((index as unknown as PictureIndex).pictures.map(([id, joined]) => [id, joined.split('|').map(spokenAs)]))
    for (const [word, ways] of Object.entries(TWO_WAYS)) {
      expect(ways[0].id).not.toBe(ways[1].id)
      for (const way of ways) {
        for (const picture of way.pictures ?? []) {
          expect(names.get(picture)).toContain(word)
          expect(wayFor(ways, picture)).toBe(way)
        }
      }
    }
  })

  it('covers common classroom words', () => {
    expect(['finished', 'loud', "don't like", 'toilet', 'lunchbox', 'i'].filter((word) => !words.has(word))).toEqual([])
    expect(MORE_WORDS.every((word) => words.has(spokenAs(word)))).toBe(true)
  })
})
