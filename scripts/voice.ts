/**
 * Lists what to record, for scripts/record-voice.mjs:
 *
 *   npm run voice:list
 *
 * Writes library/voice-list.json. Every entry is a public library word or one of our own,
 * never anything a teacher typed. See docs/picture-library.md.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PictureIndex } from '../src/library/search.ts'
import { recordedWords, recordingName, waysToSay } from '../src/speech/recordings.ts'

const ROOT = join(import.meta.dirname, '..')

/** Things a voice would read out wrongly as they're written. */
const READ_AS: Record<string, string> = {
  '1/2': 'one half',
  '1/4': 'one quarter',
  '3/4': 'three quarters',
  '2/4': 'two four',
  '4/4': 'four four',
  '4x4': 'four by four',
  '24h': 'twenty four hours',
  'a.m': 'A M',
  'p.m': 'P M',
  'w.c': 'W C',
  dr: 'Doctor',
  hr: 'hour',
  km: 'kilometre',
  us: 'us',
  who: 'who',
  pet: 'pet',
  salt: 'salt',
  aids: 'aids',
  it: 'it',
}

/** Only ever a doing word in the library, but a voice says the naming word. */
const STRESSED: Record<string, string> = {
  conduct: 'kən.ˈdʌkt',
  permit: 'pə.ˈmɪt',
  produce: 'pɹə.ˈdju:s',
}

/** Phrases holding a word that's said two ways, and which one is meant. */
const INSIDE: Record<string, [word: string, ipa: string]> = {
  'bass clef': ['bass', 'beɪs'],
  'bass drum': ['bass', 'beɪs'],
  'bass guitar': ['bass', 'beɪs'],
  'bass horn': ['bass', 'beɪs'],
  'double bass': ['bass', 'beɪs'],
  'electric bass': ['bass', 'beɪs'],
  'string bass': ['bass', 'beɪs'],
  'sea bass': ['bass', 'bæs'],
  'bow tie': ['bow', 'bəʊ'],
  'tie a bow': ['bow', 'bəʊ'],
  'untie a bow': ['bow', 'bəʊ'],
  'close to': ['close', 'kləʊs'],
  'live-bearing': ['live', 'laɪv'],
  'record player': ['record', 'ˈɹɛ.kɔːd'],
  'vynil record': ['record', 'ˈɹɛ.kɔːd'],
  'scratch a wound': ['wound', 'wu:nd'],
  'staple a wound': ['wound', 'wu:nd'],
  'tear down': ['tear', 'tɛə'],
  'wind-up toy': ['wind', 'waɪnd'],
  'x-ray lead apron': ['lead', 'lɛd'],
  'x-ray lead shield': ['lead', 'lɛd'],
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const say = (word: string, ipa: string, phrase = word) => {
  const tagged = `<phoneme alphabet="ipa" ph="${ipa}">${escape(word)}</phoneme>`
  return `<speak>${escape(phrase).replace(word, tagged)}</speak>`
}

function read(word: string, written: string): string {
  if (Object.hasOwn(READ_AS, word)) return READ_AS[word]!
  // A letter on its own is its name, and "00:30h" is a time.
  if (/^[a-z]$/.test(word)) return word.toUpperCase()
  return written.replace(/[\u00ad\u200b]/g, '').replace(/[’´]/g, "'").replace(/^(\d+:\d+)h$/, '$1')
}

const index = JSON.parse(readFileSync(join(ROOT, 'src/library/pictures.json'), 'utf8')) as PictureIndex
const list: { name: string; word: string; text?: string; ssml?: string }[] = []
for (const [word, written] of recordedWords(index)) {
  const ways = waysToSay(word)
  if (ways) for (const way of ways) list.push({ name: await recordingName(word, way), word, ssml: say(word, way.ipa) })
  else if (Object.hasOwn(STRESSED, word)) list.push({ name: await recordingName(word), word, ssml: say(word, STRESSED[word]!) })
  else if (Object.hasOwn(INSIDE, word)) {
    list.push({ name: await recordingName(word), word, ssml: say(...INSIDE[word]!, word) })
  } else list.push({ name: await recordingName(word), word, text: read(word, written) })
}
if (new Set(list.map(({ name }) => name)).size !== list.length) throw new Error('Two recordings share a name')
mkdirSync(join(ROOT, 'library'), { recursive: true })
writeFileSync(join(ROOT, 'library/voice-list.json'), JSON.stringify(list, null, 1))
const letters = list.reduce((sum, { text, ssml }) => sum + (text ?? ssml!.replace(/<[^>]+>/g, '')).length, 0)
console.log(`${list.length} recordings, ${letters} characters.`)
