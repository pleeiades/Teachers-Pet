/** Made by `npm run library:index`. See docs/picture-library.md. */
export interface PictureIndex {
  credit: string
  tags: string[]
  /** ARASAAC's number, its names joined with |, and the positions of its tags. */
  pictures: [id: number, names: string, tags: number[]][]
}

export interface Picture {
  id: number
  /** ARASAAC's main name for it. */
  name: string
}

interface Entry extends Picture {
  names: string[]
  tags: string[]
}

export type Library = Entry[]

/** Classroom words ARASAAC lists under another name. */
const AUSTRALIAN: Record<string, string> = {
  arvo: 'afternoon',
  brekkie: 'breakfast',
  bubbler: 'drinking fountain',
  capsicum: 'pepper',
  chook: 'chicken',
  footy: 'football',
  'icy pole': 'ice lolly',
  lollies: 'sweets',
  lolly: 'sweet',
  lunchbox: 'lunch box',
  'morning tea': 'snack',
  mozzie: 'mosquito',
  nan: 'grandma',
  nanna: 'grandma',
  pop: 'grandpa',
  'school bag': 'backpack',
  schoolbag: 'backpack',
  swimmers: 'swimsuit',
  texta: 'felt-tip pen',
  togs: 'swimsuit',
  tuckshop: 'dining hall',
}

/** Too common to search for on their own when a whole phrase finds nothing. */
const SMALL_WORDS = new Set('a an and are at for in is it my of on or our the to we with your'.split(' '))

function plain(text: string): string {
  const simple = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/’/g, "'")
    .toLowerCase()
    .replace(/[.,!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  // There are pictures for "?" and "!" themselves.
  return simple || text.trim()
}

export function readIndex(index: PictureIndex): Library {
  return index.pictures.map(([id, joined, tags]) => {
    const names = joined.split('|')
    return { id, name: names[0]!, names: names.map(plain), tags: tags.map((i) => plain(index.tags[i]!)) }
  })
}

let library: Promise<Library> | undefined

/** Loads the index once. It is one of the app's own files, so it also works offline. */
export function loadLibrary(): Promise<Library> {
  library ??= import('./pictures.json').then((file) => readIndex(file.default as unknown as PictureIndex))
  // A failed load can be tried again.
  library.catch(() => (library = undefined))
  return library
}

/** Finds pictures for a word or phrase, best first. Runs on the device, so the words go nowhere. */
export function searchPictures(entries: Library, query: string, limit: number): Picture[] {
  const wanted = plain(query)
  if (!wanted) return []
  const found = best(entries, limit, (entry) => score(entry, wanted))
  if (found.length > 0) return found

  const words = wanted.split(' ').filter((word) => !SMALL_WORDS.has(word))
  return best(entries, limit, (entry) => {
    const matched = words.filter((word) => score(entry, word) < 2).length
    return matched === 0 ? Infinity : -matched
  })
}

/**
 * The picture to suggest without being asked. Only an exact name, its plural or its
 * Australian name will do, because a near match could teach the wrong word.
 */
export function suggestPicture(entries: Library, word: string): Picture | null {
  const wanted = plain(word)
  if (!wanted) return null
  return best(entries, 1, (entry) => {
    const rating = score(entry, wanted)
    return rating < 2 ? rating : Infinity
  })[0] ?? null
}

function best(entries: Library, limit: number, rate: (entry: Entry) => number): Picture[] {
  return entries
    .map((entry) => ({ entry, rating: rate(entry) }))
    .filter(({ rating }) => rating < Infinity)
    .sort((a, b) => a.rating - b.rating)
    .slice(0, limit)
    .map(({ entry: { id, name } }) => ({ id, name }))
}

/** Lower is better. A picture's first name describes it best, so later ones count a little less. */
function score(entry: Entry, wanted: string): number {
  const forms = otherForms(wanted)
  let lowest = Infinity
  entry.names.forEach((name, i) => {
    const later = Math.min(i, 9) / 10
    if (name === wanted) lowest = Math.min(lowest, later)
    else if (forms.includes(name)) lowest = Math.min(lowest, 1 + later)
    else if (` ${name} `.includes(` ${wanted} `)) lowest = Math.min(lowest, 2 + later)
    else if (wanted.length > 1 && ` ${name}`.includes(` ${wanted}`)) lowest = Math.min(lowest, 3 + later)
  })
  if (lowest === Infinity && (entry.tags.includes(wanted) || entry.tags.some((tag) => forms.includes(tag)))) return 4
  return lowest
}

/** The other of singular and plural, and what ARASAAC calls an Australian word. */
function otherForms(word: string): string[] {
  const forms = [`${word}s`, `${word}es`]
  if (word.endsWith('ies')) forms.push(`${word.slice(0, -3)}y`)
  if (word.endsWith('es')) forms.push(word.slice(0, -2))
  if (word.endsWith('s')) forms.push(word.slice(0, -1))
  if (word.endsWith('y')) forms.push(`${word.slice(0, -1)}ies`)
  const elsewhere = Object.hasOwn(AUSTRALIAN, word) && AUSTRALIAN[word]
  if (elsewhere) forms.push(elsewhere)
  return forms
}
