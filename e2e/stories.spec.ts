import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { givePictures, giveVoice, spoken } from './fixtures.ts'

const problems: string[] = []

test.beforeEach(async ({ page, baseURL }) => {
  problems.length = 0
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL!) && !/^(blob|data):/.test(request.url())) problems.push(request.url())
  })
  await page.goto('/#/stories')
  await page.getByRole('button', { name: 'New story' }).click()
  await expect(page.getByLabel('Story title')).toHaveValue('New story')
})

test.afterEach(() => expect(problems).toEqual([]))

/** A made-up picture, drawn in the page, with a hidden camera name added as a phone would. */
async function photo(page: Page, colour: string, width = 2400, height = 1800) {
  const base64 = await page.evaluate(
    ([fill, w, h]) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
      const context = canvas.getContext('2d')!
      context.fillStyle = fill
      context.fillRect(0, 0, w, h)
      return canvas.toDataURL('image/jpeg').split(',')[1]!
    },
    [colour, width, height] as const,
  )
  const jpeg = Buffer.from(base64, 'base64')
  const note = Buffer.from('SecretCameraName')
  const comment = Buffer.concat([Buffer.from([0xff, 0xfe, 0, note.length + 2]), note])
  const buffer = Buffer.concat([jpeg.subarray(0, 2), comment, jpeg.subarray(2)])
  return { name: `${colour}.jpg`, mimeType: 'image/jpeg', buffer }
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(overflow, 'the page should not scroll sideways').toBeLessThanOrEqual(0)
}

async function writeStory(page: Page) {
  await page.getByLabel('Story title').fill('Going to the library')
  await page.getByLabel('Words on page 1').fill('On Tuesday at 10:30 we go to the library.')
  await page.getByLabel('Add a photo for page 1').setInputFiles(await photo(page, 'teal'))
  await expect(page.getByRole('button', { name: 'Remove the picture from page 1' })).toBeVisible()
  await page.getByRole('button', { name: 'Add a page' }).click()
  await expect(page.getByLabel('Words on page 2')).toBeFocused()
  await page.keyboard.type('I can choose one book to borrow.')
  await page.getByLabel('Add several photos').setInputFiles([await photo(page, 'orange'), await photo(page, 'plum', 900, 1600)])
  await expect(page.getByRole('heading', { name: 'Page 4 of 4' })).toBeVisible()
}

test('a story is written with photos, and saves itself', async ({ page }) => {
  await writeStory(page)
  await expectAccessible(page)
  await page.reload()
  await expect(page.getByLabel('Story title')).toHaveValue('Going to the library')
  await expect(page.getByLabel('Words on page 2')).toHaveValue('I can choose one book to borrow.')
  await expect(page.getByRole('img', { name: /^Picture/ })).toHaveCount(3)

  // Photos are stored smaller, without what the camera hid in them.
  const stored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open('teachers-pet')
      request.onsuccess = () => resolve(request.result)
    })
    const assets = await new Promise<{ bytes: ArrayBuffer }[]>((resolve) => {
      const request = db.transaction('assets').objectStore('assets').getAll()
      request.onsuccess = () => resolve(request.result)
    })
    db.close()
    return Promise.all(
      assets.map(async ({ bytes }) => {
        const { width, height } = await createImageBitmap(new Blob([bytes]))
        return { longest: Math.max(width, height), leaks: new TextDecoder('latin1').decode(bytes).includes('Secret') }
      }),
    )
  })
  expect(stored).toEqual(Array(3).fill({ longest: 1600, leaks: false }))
})

test('pages move by keyboard, and a deleted page can be put back', async ({ page }) => {
  await writeStory(page)
  await page.getByRole('button', { name: 'Move page 1 down' }).press('Enter')
  await expect(page.getByLabel('Words on page 1')).toHaveValue('I can choose one book to borrow.')
  await expect(page.getByRole('button', { name: 'Move page 2 down' })).toBeFocused()
  await page.getByRole('button', { name: 'Move page 2 up' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Move page 1 down' })).toBeFocused()

  await page.getByRole('button', { name: 'Delete page 1' }).click()
  await expect(page.getByLabel('Words on page 1')).toHaveValue('I can choose one book to borrow.')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByLabel('Words on page 1')).toHaveValue('On Tuesday at 10:30 we go to the library.')
})

test('stories stay off the home page, where the class might see them', async ({ page }) => {
  await writeStory(page)
  await page.goto('/#/')
  await expect(page.getByText('1 story')).toBeVisible()
  await expect(page.getByText('Going to the library')).toHaveCount(0)
  await expect(page.locator('main img')).toHaveCount(0)
  await page.goto('/#/stories')
  await expect(page.getByRole('link', { name: 'Going to the library' })).toBeVisible()
  await expect(page.locator('main img')).toHaveCount(1)
})

test('a file that is not a photo is explained', async ({ page }) => {
  await page
    .getByLabel('Add a photo for page 1')
    .setInputFiles({ name: 'notes.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('hello') })
  await expect(page.getByText('That file couldn’t be opened as a photo.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print' })).toBeDisabled()
  // The app logs the reason too, which is expected here.
  expect(problems.splice(0)).toEqual([expect.stringContaining('couldn’t be opened as a photo')])
})

test('a story is read one page at a time', async ({ page }) => {
  await writeStory(page)
  await page.getByRole('button', { name: 'Read on screen' }).click()
  const reader = page.getByRole('dialog', { name: 'Going to the library' })
  await expect(reader.getByText('On Tuesday at 10:30')).toBeVisible()
  await expect(reader.getByText('This story doesn’t remember what you tap.')).toBeInViewport({ ratio: 1 })
  await expectAccessible(page)
  await reader.getByRole('button', { name: 'Next' }).click()
  await expect(reader.getByText('I can choose one book')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(reader.getByText('Page 4 of 4')).toBeVisible()
  await reader.getByRole('button', { name: 'Finish' }).click()
  await expect(reader).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Read on screen' })).toBeFocused()
})

test('a library picture is found from the words on the page, and stays without internet', async ({ page, context }) => {
  await givePictures(page)
  const asked: string[] = []
  page.on('request', (request) => request.url().includes('/library/pictures/') && asked.push(request.url()))
  await page.getByLabel('Words on page 1').fill('Sam and I will line up at the library.')
  const find = page.getByRole('button', { name: 'Find a picture for page 1' })
  await find.click()
  const dialog = page.getByRole('dialog', { name: 'Picture for page 1' })
  const words = dialog.getByRole('group', { name: 'Words from this page' })
  await expect(words.getByRole('button')).toHaveText(['line', 'up', 'library'])
  // The web host can see which pictures load, so none do until the teacher chooses a word.
  expect(asked).toEqual([])
  await words.getByRole('button', { name: 'library' }).click()
  const first = dialog.getByRole('list', { name: 'Pictures' }).getByRole('button').first()
  await expect(first).toHaveText(/library/i)
  await expectAccessible(page)
  await first.click()
  await expect(dialog).toHaveCount(0)
  await expect(find).toBeFocused()

  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('img', { name: 'Picture' })).toBeVisible()
  await page.getByRole('button', { name: 'Print' }).click()
  await expect(page.getByRole('region', { name: 'Preview' }).getByText('Pictograms by Sergio Palao')).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()

  // Swapping in the teacher's own photo takes the credit away again.
  await page.getByLabel('Add a photo for page 1').setInputFiles(await photo(page, 'teal'))
  await page.getByRole('button', { name: 'Print' }).click()
  await expect(page.getByRole('button', { name: 'Print 2 A4 sheets' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Preview' }).getByText('Pictograms by Sergio Palao')).toHaveCount(0)
})

test('pages are read aloud with the device’s own voice, and stop when the page turns', async ({ page }) => {
  await giveVoice(page, 60_000)
  await page.reload()
  await writeStory(page)
  await page.getByRole('button', { name: 'Read on screen' }).click()
  const reader = page.getByRole('dialog', { name: 'Going to the library' })
  const read = reader.getByRole('button', { name: 'Read aloud' })
  await read.click()
  await reader.getByRole('button', { name: 'Stop' }).click()
  await read.click()
  await expectAccessible(page)
  await reader.getByRole('button', { name: 'Next' }).click()
  await read.click()
  await reader.getByRole('button', { name: 'Next' }).click()
  // The third page has only a photo.
  await expect(read).toBeDisabled()
  const first = 'Aussie: On Tuesday at 10:30 we go to the library.'
  expect(await spoken(page)).toEqual([first, first, 'Aussie: I can choose one book to borrow.'])
})

test('a device with no voice of its own says so', async ({ page }) => {
  await page.addInitScript(() => {
    const online = { name: 'Online', lang: 'en-AU', localService: false, default: true }
    Object.defineProperty(window, 'speechSynthesis', {
      value: { getVoices: () => [online], addEventListener() {}, cancel() {} },
    })
  })
  await page.reload()
  await page.getByLabel('Words on page 1').fill('We go to the library.')
  await page.getByRole('button', { name: 'Read on screen' }).click()
  await expect(page.getByText('This device has no English voice of its own')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Read aloud' })).toHaveCount(0)
})

test('a story prints one A4 page for each sheet', async ({ page }) => {
  await writeStory(page)
  await page.getByRole('button', { name: 'Print' }).click()
  await expect(page.getByRole('button', { name: 'Print 5 A4 sheets' })).toBeVisible()
  await expectAccessible(page)

  // Note what the browser is asked to print, since a test can't use the print window.
  await page.evaluate(() => {
    window.print = () => {
      const photos = [...document.querySelectorAll<HTMLImageElement>('.story-print img')]
      document.body.dataset.printed = `${photos.filter((img) => img.naturalWidth > 0).length} photos`
    }
  })
  await page.getByRole('button', { name: 'Print 5 A4 sheets' }).click()
  // The first photo is on the title page as well.
  await expect(page.locator('body')).toHaveAttribute('data-printed', '4 photos')
  await expect(page).toHaveTitle('Social Story | Teacher’s Pet')
  expect(pageSizes(await page.pdf({ preferCSSPageSize: true }))).toEqual(Array(5).fill('595x842'))

  await page.locator('label', { hasText: /^4$/ }).click()
  await page.getByText('Queensland handwriting').click()
  await expect(page.getByRole('button', { name: 'Print 2 A4 sheets' })).toBeVisible()
  expect(pageSizes(await page.pdf({ preferCSSPageSize: true }))).toEqual(Array(2).fill('595x842'))
})

/** Each page's size in points. A4 is 595 by 842. */
const pageSizes = (pdf: Buffer) =>
  [...pdf.toString('latin1').matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map(
    ([, width, height]) => `${Math.round(Number(width))}x${Math.round(Number(height))}`,
  )
