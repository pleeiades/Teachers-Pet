import type { Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { sampleContents } from '../tests/sample.ts'
import { expect, expectAccessible, test } from './fixtures.ts'

/** Stands in for the copied pictures, which aren't kept in the repository. */
async function givePictures(page: Page) {
  const { assets } = await sampleContents()
  await page.route('**/library/pictures/*.png', (route) =>
    route.fulfill({ contentType: 'image/png', body: Buffer.from(assets[0]!.bytes) }),
  )
}

async function newTopic(page: Page, words: string) {
  await givePictures(page)
  await page.goto('/#/topics')
  await page.getByRole('button', { name: 'New topic' }).click()
  await page.getByLabel('Topic name').fill('Wild weather')
  await page.getByLabel(/Type or paste/).fill(words)
  await page.getByRole('button', { name: 'Add words' }).click()
}

const words = (page: Page) => page.getByRole('list', { name: 'Words in this topic' }).getByRole('button')
const pages = (page: Page) => page.getByRole('list', { name: 'Pages to print' }).getByRole('img')

test('one word list makes a board, which can take new words later', async ({ page }) => {
  await newTopic(page, 'rain, cloud\n1. wind\nrain')
  await expect(words(page)).toHaveText(['rain', 'cloud', 'wind'])
  await expect(words(page).locator('img')).toHaveCount(3)
  await expectAccessible(page)

  await page.getByRole('button', { name: 'Make a board with 3 words' }).click()
  await expect(page.getByLabel('Board name')).toHaveValue('Wild weather')
  await expect(page.getByRole('button', { name: 'Row 1, column 1, rain' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tap and hear' })).toBeEnabled()

  await page.goBack()
  await page.getByLabel(/Type or paste/).fill('sun, hail')
  await page.getByRole('button', { name: 'Add words' }).click()
  await expect(words(page).locator('img')).toHaveCount(5)
  await page.getByRole('button', { name: 'Add 2 new words to it' }).click()
  await expect(page.getByText('Added to the board.')).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Open the board' }).click()
  await expect(page.getByRole('button', { name: 'Row 1, column 1, rain' })).toBeVisible()
  await expect(page.getByRole('button', { name: /, hail$/ })).toBeVisible()

  // A copy of the topic makes its own board, and leaves this one alone.
  await page.goto('/#/topics')
  await page.getByRole('button', { name: 'Copy' }).click()
  await page.getByRole('link', { name: 'Wild weather (copy)' }).click()
  await expect(page.getByRole('button', { name: 'Make a board with 5 words' })).toBeVisible()
})

test('worksheets come at the support levels the teacher picks', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }))
  await newTopic(page, 'rain, cloud, zzgrommet')
  await expect(words(page).locator('img')).toHaveCount(2)

  await words(page).first().click()
  const sentence = page.getByLabel('Sentence for the worksheets')
  await sentence.fill('It was raining.')
  await expect(page.getByText('This sentence needs to use “rain”')).toBeVisible()
  await sentence.fill('The rain fills our tank.')
  await expect(page.getByText('“rain” will be a gap')).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Done' }).click()

  await page.getByText('Worksheets', { exact: true }).click()
  await expect(pages(page)).toHaveCount(5)
  await expect(page.getByText('1 word has no picture:')).toBeVisible()
  await expectAccessible(page)
  await page.getByLabel(/^Trace/).click()
  await page.getByLabel(/^Match/).click()
  await expect(pages(page)).toHaveCount(3)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Get a PDF to print' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('Wild weather worksheets.pdf')
  expect((await readFile(await download.path())).toString('latin1')).toContain('/Count 3')

  // The choice is still there next time.
  await page.reload()
  await page.getByText('Worksheets', { exact: true }).click()
  await expect(page.getByLabel(/^Trace/)).not.toBeChecked()
})

test('flash cards and a word wall show what will print', async ({ page }) => {
  await newTopic(page, 'rain, cloud, wind, sun, hail')
  await expect(words(page).locator('img')).toHaveCount(5)
  await page.getByText('Flash cards', { exact: true }).click()
  await expect(pages(page)).toHaveCount(2)
  await page.getByText('On separate cards').click()
  await expect(pages(page)).toHaveCount(3)
  await page.getByText('8 small').click()
  await expect(pages(page)).toHaveCount(2)
  await expectAccessible(page)
  await page.getByText('Word wall', { exact: true }).click()
  await expect(pages(page)).toHaveCount(2)
  // Something other than white paper was drawn.
  await expect
    .poll(() =>
      pages(page)
        .first()
        .evaluate((canvas: HTMLCanvasElement) =>
          canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data.some((value) => value < 100),
        ),
    )
    .toBe(true)
})

test('a removed word can be put back, and a lost connection is explained', async ({ page }) => {
  await newTopic(page, 'rain, cloud')
  await expect(words(page).locator('img')).toHaveCount(2)
  await words(page).first().click()
  await page.getByRole('button', { name: 'Remove this word' }).click()
  await expect(words(page)).toHaveText(['cloud'])
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(words(page)).toHaveText(['rain', 'cloud'])

  await page.route('**/library/pictures/*.png', (route) => route.fulfill({ contentType: 'text/html', body: 'Sign in' }))
  await page.getByLabel(/Type or paste/).fill('wind')
  await page.getByRole('button', { name: 'Add words' }).click()
  await expect(page.getByText('Some pictures couldn’t be added.')).toBeVisible()
  await expect(words(page)).toHaveText(['rain', 'cloud', /wind/])
})
