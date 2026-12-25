import { describe, expect, it } from 'vitest'
import index from '../src/library/pictures.json'
import { readIndex, suggestPicture, type PictureIndex } from '../src/library/search.ts'
import { boardModel } from '../src/tools/boards/model.ts'
import { addMissing, boardFrom, missingFrom } from '../src/tools/topics/board.ts'
import { MAX_WORDS, topicModel, type TopicData } from '../src/tools/topics/model.ts'
import { chunk, mixUp, needPictures, planPages } from '../src/tools/topics/sheets.ts'
import { GAP, addWords, newTopic, readList, withGap } from '../src/tools/topics/words.ts'

const IMAGE = 'a'.repeat(64)

/** A topic where every word has a picture, apart from those starting with "no". */
function topicOf(...words: string[]): TopicData {
  const { data } = addWords(newTopic(), words)
  return {
    ...data,
    words: data.words.map((entry) => (entry.word.startsWith('no') ? entry : { ...entry, image: IMAGE, arasaacId: 1 })),
  }
}
const many = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`)

describe('the word list', () => {
  it('reads a list however it was pasted', () => {
    expect(readList('rain, big  cloud\n\n1. wind\r\n• storm; 2) 3.5 metres\t- hail')).toEqual([
      'rain', 'big cloud', 'wind', 'storm', '3.5 metres', 'hail',
    ])
    expect(readList('well-being, 3.5')).toEqual(['well-being', '3.5'])
  })

  it('skips repeats, and hands back what does not fit', () => {
    const { data } = addWords(newTopic(), ['Rain', 'rain', 'don’t', "don't"])
    expect(data.words.map((entry) => entry.word)).toEqual(['Rain', 'don’t'])
    const full = addWords(data, [...many(MAX_WORDS), 'x'.repeat(41)])
    expect(full.data.words).toHaveLength(MAX_WORDS)
    expect(full.left).toEqual(['word28', 'word29', 'x'.repeat(41)])
    expect(topicModel.check(full.data, 'topic')).toEqual(full.data)
  })

  it('only suggests a picture with the same name', () => {
    const library = readIndex(index as unknown as PictureIndex)
    expect(suggestPicture(library, 'Rain')?.name).toBe('rain')
    expect(suggestPicture(library, 'togs')).not.toBeNull()
    expect(suggestPicture(library, 'my big dog')).toBeNull()
    expect(suggestPicture(library, ' ')).toBeNull()
  })
})

describe('gaps in sentences', () => {
  const gap = (word: string, sentence: string) => withGap({ word, sentence })
  it('takes out the whole word, every time it is used', () => {
    expect(gap('cat', 'Cat, meet the other cat.')).toBe(`${GAP}, meet the other ${GAP}.`)
    expect(gap('ice cream', 'I like ice  cream!')).toBe(`I like ${GAP}!`)
    expect(gap('don’t', "We don't run.")).toBe(`We ${GAP} run.`)
    expect(gap('what?', 'He said what?')).toBe(`He said ${GAP}`)
  })
  it('leaves longer words alone', () => {
    expect(gap('cat', 'Catch the bobcat.')).toBeNull()
    expect(gap('caf', 'The café is open.')).toBeNull()
    expect(gap('', 'Nothing here.')).toBeNull()
  })
})

describe('the board', () => {
  it('holds every word, for any number of them', () => {
    for (let n = 1; n <= MAX_WORDS; n++) {
      const board = boardModel.check(boardFrom(topicOf(...many(n)).words), 'board')
      expect(board.cells.filter((square) => square.word)).toHaveLength(n)
      expect(board.cols - board.rows).toBeLessThanOrEqual(1)
    }
  })

  it('takes new words without moving the old ones', () => {
    const board = boardFrom(topicOf('a', 'b', 'c', 'd').words)
    const words = topicOf('A', 'b', 'c', 'd', 'e', 'f').words
    expect(missingFrom(board, words).map((entry) => entry.word)).toEqual(['e', 'f'])
    const grown = boardModel.check(addMissing(board, words), 'board')
    const at = (row: number, col: number) => grown.cells[row * grown.cols + col]!.word
    expect([at(0, 0), at(0, 1), at(1, 0), at(1, 1)]).toEqual(['a', 'b', 'c', 'd'])
    expect(missingFrom(grown, words)).toEqual([])
  })

  it('refuses when the board is full', () => {
    const full = { rows: 8, cols: 8, cells: many(64).map((word) => ({ word, image: null, sound: null, arasaacId: null })) }
    expect(addMissing(full, topicOf('new').words)).toBeNull()
  })
})

describe('planning pages', () => {
  it('never leaves a word alone on the last page', () => {
    for (let n = 2; n <= MAX_WORDS; n++) {
      const pages = chunk(many(n), 6)
      expect(pages.flat()).toEqual(many(n))
      expect(pages.every((page) => page.length >= 2 && page.length <= 6)).toBe(true)
    }
  })

  it('mixes words so none is level with its picture, the same way each time', () => {
    for (let n = 2; n <= 8; n++) {
      const mixed = mixUp(many(n))
      expect([...mixed].sort()).toEqual(many(n))
      expect(mixed.some((word, i) => word === `word${i}`)).toBe(false)
      expect(mixUp(many(n))).toEqual(mixed)
    }
  })

  it('makes only the worksheets that were ticked, most support first', () => {
    const topic = topicOf('rain', 'nope', 'wind')
    topic.words[0]!.sentence = 'The rain is wet.'
    const kinds = (data: TopicData) => planPages(data, 'worksheets').map((page) => page.kind)
    expect(kinds(topic)).toEqual(['match', 'trace', 'write', 'gaps', 'own'])
    expect(kinds({ ...topic, print: { ...topic.print, worksheets: ['write', 'match'] } })).toEqual(['match', 'write'])
    expect(needPictures(topic, 'worksheets').map((entry) => entry.word)).toEqual(['nope'])
    expect(needPictures(topic, 'wall')).toEqual([])
  })

  it('puts a picture and its word side by side when cards are separate', () => {
    const topic = topicOf('rain', 'nope', 'wind')
    const [page] = planPages({ ...topic, print: { ...topic.print, cardStyle: 'apart' } }, 'cards')
    expect(page).toMatchObject({
      credit: true,
      cards: [{ word: null, image: IMAGE }, { word: 'rain' }, { word: null, image: IMAGE }, { word: 'wind' }],
    })
  })
})
