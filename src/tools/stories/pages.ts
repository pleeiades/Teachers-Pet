import { MAX_PAGES, type StoryData, type StoryPage } from './model.ts'

export const newPage = (image: string | null = null): StoryPage => ({
  id: crypto.randomUUID(),
  sentence: '',
  image,
  arasaacId: null,
})

export const newStory = (): StoryData => ({
  pages: [newPage()],
  layout: { perSheet: 'one', textSize: 'large', lettering: 'plain', titlePage: true },
})

export const isBlank = (page: StoryPage) => !page.image && !page.sentence.trim()

/** The pages worth reading or printing. */
export const finishedPages = (data: StoryData) => data.pages.filter((page) => !isBlank(page))

export function editPage(data: StoryData, id: string, change: Partial<StoryPage>): StoryData {
  return { ...data, pages: data.pages.map((page) => (page.id === id ? { ...page, ...change } : page)) }
}

export function insertPage(data: StoryData, page: StoryPage, at = data.pages.length): StoryData {
  if (data.pages.length >= MAX_PAGES || data.pages.some((p) => p.id === page.id)) return data
  return { ...data, pages: data.pages.toSpliced(at, 0, page) }
}

export function removePage(data: StoryData, id: string): StoryData {
  return { ...data, pages: data.pages.filter((page) => page.id !== id) }
}

export function movePage(data: StoryData, id: string, by: -1 | 1): StoryData {
  const from = data.pages.findIndex((page) => page.id === id)
  const to = from + by
  if (from < 0 || to < 0 || to >= data.pages.length) return data
  return { ...data, pages: data.pages.toSpliced(from, 1).toSpliced(to, 0, data.pages[from]!) }
}

/** Fills blank pages that have no words or photo first, then adds pages, one photo each. */
export function addPhotos(data: StoryData, images: string[]): StoryData {
  const waiting = [...images]
  const pages = data.pages.map((page) => (isBlank(page) && waiting.length ? { ...page, image: waiting.shift()! } : page))
  return { ...data, pages: [...pages, ...waiting.map((image) => newPage(image))].slice(0, MAX_PAGES) }
}
