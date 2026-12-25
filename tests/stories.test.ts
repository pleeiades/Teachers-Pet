import { describe, expect, it } from 'vitest'
import { isStudentRecord } from '../src/storage/sensitivity.ts'
import { storyModel, type StoryData } from '../src/tools/stories/model.ts'
import { addPhotos, insertPage, movePage, newPage, newStory, removePage } from '../src/tools/stories/pages.ts'
import { fitText, needsCredit, toSheets } from '../src/tools/stories/sheets.ts'

const photo = (n: number) => String(n).repeat(64)
const story = (sentences: string[], layout: Partial<StoryData['layout']> = {}): StoryData => ({
  pages: sentences.map((sentence) => ({ ...newPage(), sentence })),
  layout: { ...newStory().layout, ...layout },
})
const words = (data: StoryData) => data.pages.map((page) => page.sentence)

it('treats every story as a student record', () => {
  expect(isStudentRecord({ kind: 'story', studentId: null })).toBe(true)
})

describe('story pages', () => {
  it('accepts a new story and refuses an unknown layout', () => {
    expect(storyModel.check(newStory(), 'story')).toBeTruthy()
    const wrong = { ...newStory(), layout: { ...newStory().layout, titlePage: 'yes' } }
    expect(() => storyModel.check(wrong, 'story')).toThrow('titlePage')
  })

  it('moves pages and stops at the ends', () => {
    const data = story(['a', 'b', 'c'])
    expect(words(movePage(data, data.pages[0]!.id, 1))).toEqual(['b', 'a', 'c'])
    expect(words(movePage(data, data.pages[2]!.id, -1))).toEqual(['a', 'c', 'b'])
    expect(movePage(data, data.pages[0]!.id, -1)).toBe(data)
    expect(movePage(data, data.pages[2]!.id, 1)).toBe(data)
  })

  it('puts a deleted page back once, where it was', () => {
    const data = story(['a', 'b', 'c'])
    const page = data.pages[1]!
    const restored = insertPage(removePage(data, page.id), page, 1)
    expect(restored).toEqual(data)
    expect(insertPage(restored, page, 1)).toBe(restored)
  })

  it('uses blank pages before adding more for photos', () => {
    const data = addPhotos(story(['a', '', 'c']), [photo(1), photo(2)])
    expect(data.pages.map((page) => page.image)).toEqual([null, photo(1), null, photo(2)])
  })
})

describe('printing a story', () => {
  it('leaves out blank pages and counts the title page', () => {
    const sizes = (data: StoryData) => toSheets(data).map((sheet) => sheet.length)
    const sentences = ['a', ' ', 'b', 'c', 'd']
    expect(sizes(story(sentences))).toEqual([1, 1, 1, 1, 1])
    expect(sizes(story(sentences, { perSheet: 'two', titlePage: false }))).toEqual([2, 2])
    expect(sizes(story(sentences, { perSheet: 'four' }))).toEqual([4, 1])
    expect(toSheets(newStory())).toEqual([])
  })

  it('shrinks only text that would not fit', () => {
    const { layout } = story([], { perSheet: 'four', textSize: 'extra-large' })
    expect(fitText('We go to the library.', layout, true)).toBe(22)
    const long = fitText('We go to the library. '.repeat(22), layout, true)
    expect(long).toBeLessThan(15)
    expect(long).toBeGreaterThan(6)
  })

  it('credits ARASAAC only when its pictures are used', () => {
    const data = story(['a'])
    expect(needsCredit(data)).toBe(false)
    expect(needsCredit({ ...data, pages: [{ ...data.pages[0]!, image: photo(1), arasaacId: 5 }] })).toBe(true)
  })
})
