import AxeBuilder from '@axe-core/playwright'
import { expect, test as base, type Page } from '@playwright/test'
import { sampleContents } from '../tests/sample.ts'

/** Fails any test where the page logs an error, breaks the security policy or contacts another site. */
export const test = base.extend<{ watched: void }>({
  watched: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = []
      page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
      page.on('pageerror', (error) => problems.push(error.message))
      page.on('request', (request) => {
        const url = request.url()
        if (!url.startsWith(baseURL!) && !/^(blob|data):/.test(url)) problems.push(`Contacted ${url}`)
      })
      await use()
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})

export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(overflow, 'the page should not scroll sideways').toBeLessThanOrEqual(0)
}

/** Records what is spoken, because test browsers have no voices. */
export async function giveVoice(page: Page, lasts = 50) {
  await page.addInitScript((lasts) => {
    const spoken: string[] = []
    const voice = (name: string, lang: string, localService: boolean) => ({ name, lang, localService, default: false })
    Object.assign(window, { spoken })
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      spoken.push('Recording')
      return play.call(this)
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        onend?: () => void
        voice?: { name: string }
        text: string
        constructor(text: string) {
          this.text = text
        }
      },
    })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [voice('Online', 'en-AU', false), voice('US', 'en-US', true), voice('Aussie', 'en-AU', true)],
        addEventListener() {},
        cancel() {},
        speak(utterance: { text: string; voice: { name: string }; onend?: () => void }) {
          spoken.push(`${utterance.voice.name}: ${utterance.text}`)
          setTimeout(() => utterance.onend?.(), lasts)
        },
      },
    })
  }, lasts)
}

export const spoken = (page: Page) => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)

/** Stands in for the copied pictures and recorded words, which aren't kept in the repository. */
export async function givePictures(page: Page) {
  const { assets } = await sampleContents()
  await page.route('**/library/pictures/*.png', (route) =>
    route.fulfill({ contentType: 'image/png', body: Buffer.from(assets[0]!.bytes) }),
  )
  await page.route('**/library/voice/olivia/*.mp3', (route) =>
    route.fulfill({ contentType: 'audio/mpeg', body: silence(route.request().url()) }),
  )
}

/** Half a second of silence as an MP3. The note after the sound makes each one a different file. */
function silence(note: string): Buffer {
  const frame = Buffer.alloc(96)
  frame.set([0xff, 0xf3, 0x44, 0xc0])
  return Buffer.concat([...Array<Buffer>(20).fill(frame), Buffer.from(note)])
}

export { expect }
