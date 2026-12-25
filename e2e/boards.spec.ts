import type { Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { sampleContents } from '../tests/sample.ts'
import { expect, expectAccessible, givePictures, giveVoice, spoken, test } from './fixtures.ts'

async function addSquare(page: Page, at: number, word: string) {
  const { row, column } = { row: Math.floor(at / 3) + 1, column: (at % 3) + 1 }
  await page.getByRole('button', { name: `Row ${row}, column ${column}, empty` }).click()
  await page.getByLabel('Word', { exact: true }).fill(word)
  const first = page.getByRole('list', { name: 'Pictures' }).getByRole('button').first()
  await expect(first).toHaveText(new RegExp(word, 'i'))
  await first.click()
  await expect(first).toHaveAttribute('aria-pressed', 'true')
}

async function newBoard(page: Page) {
  await page.goto('/#/boards')
  await page.getByRole('button', { name: 'New board' }).click()
  await page.getByLabel('Board name').fill('Weather')
}

test('a teacher makes a board, and a student hears it without internet', async ({ page, context }) => {
  await giveVoice(page)
  await givePictures(page)
  await newBoard(page)
  await addSquare(page, 0, 'rain')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  // Not a word anyone has recorded, so only the device can say it.
  await page.getByLabel('Word', { exact: true }).fill('drizzlebop')
  await page.getByRole('button', { name: 'Hear it' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('button', { name: 'Row 1, column 2, drizzlebop' })).toBeVisible()
  await expectAccessible(page)

  // The recording is fetched just after the teacher stops typing.
  const saved = () =>
    page.evaluate(
      () =>
        new Promise<string>((done) => {
          const open = indexedDB.open('teachers-pet')
          open.onsuccess = () => {
            const all = open.result.transaction('items').objectStore('items').getAll()
            all.onsuccess = () => done(JSON.stringify(all.result))
          }
        }),
    )
  await expect.poll(saved).toMatch(/"sound":"/)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload()
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('button', { name: 'Tap and hear' }).click()
  await page.getByLabel('Press and hold, then a PIN').check()
  await page.getByLabel('Choose four numbers').fill('2468')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Open the board' }).click()

  await expect(page.getByText('This board doesn’t remember what you tap.')).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await expectAccessible(page)
  const rain = page.getByRole('button', { name: 'rain' })
  await expect(rain.locator('img')).toBeVisible()
  const before = await saved()
  await rain.click()
  await page.getByRole('button', { name: 'drizzlebop' }).click()
  // The recording, then the Australian voice stored on the device, not the online one.
  expect(await spoken(page)).toEqual(['Recording', 'Aussie: drizzlebop'])
  expect(await saved()).toBe(before)

  // Back, a reload and a quick press all stay on the board.
  await page.goBack()
  await page.reload()
  const leave = page.getByRole('button', { name: 'Hold to leave' })
  await leave.click()
  await expect(rain).toBeVisible()
  await leave.focus()
  await page.keyboard.down('Enter')
  const pin = page.getByLabel('Teacher’s PIN')
  await expect(pin).toBeVisible()
  await page.keyboard.up('Enter')
  await pin.fill('1111')
  await expect(page.getByText('That isn’t the PIN')).toBeVisible()
  await pin.fill('2468')
  await expect(page.getByLabel('Board name')).toHaveValue('Weather')
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ALD boards')
})

test('a student stays on the board when a slow device loses the spare Back step', async ({ page }) => {
  await giveVoice(page)
  await givePictures(page)
  await newBoard(page)
  await addSquare(page, 0, 'rain')
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Tap and hear' }).click()
  await page.getByRole('button', { name: 'Open the board' }).click()
  const onBoard = async () => {
    await expect(page.getByText('This board doesn’t remember what you tap.')).toBeVisible()
    await expect.poll(() => page.evaluate(() => history.state)).toEqual({ studentGuard: true })
  }
  await onBoard()
  // What a slow device does by itself: Back, then a reload that keeps the mark but not the step.
  const loseStep = async () => {
    await page.evaluate(() => {
      history.pushState = () => undefined
    })
    await page.goBack()
    await page.evaluate(() => history.replaceState({ studentGuard: true }, ''))
    await page.reload()
    await onBoard()
  }

  await loseStep()
  await page.goBack()
  await onBoard()
  await expect(page.getByRole('navigation')).toHaveCount(0)

  await loseStep()
  await page.getByRole('button', { name: 'Hold to leave' }).focus()
  await page.keyboard.down('Enter')
  await expect(page.getByLabel('Board name')).toHaveValue('Weather')
  await page.keyboard.up('Enter')
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ALD boards')
})

test('the picture decides how a word like tear is said, and the teacher can change it', async ({ page }) => {
  await giveVoice(page)
  await givePictures(page)
  await newBoard(page)
  await page.getByRole('button', { name: 'Row 1, column 1, empty' }).click()
  await page.getByLabel('Word', { exact: true }).fill('tear')
  const rip = page.getByRole('button', { name: 'tear the paper' })
  const cry = page.getByRole('button', { name: 'a tear when you cry' })
  await expect(rip).toHaveAttribute('aria-pressed', 'true')
  await expectAccessible(page)

  await page.getByRole('list', { name: 'Pictures' }).getByRole('button', { name: 'tear', exact: true }).click()
  await expect(cry).toHaveAttribute('aria-pressed', 'true')
  await expect(rip).toHaveAttribute('aria-pressed', 'false')
  await rip.click()
  await expect(rip).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Hear it' }).click()
  expect(await spoken(page)).toEqual(['Recording', 'Recording'])

  await page.getByLabel('Word', { exact: true }).fill('rain')
  await expect(rip).toHaveCount(0)
})

test('squares move, and changing the size never loses a word', async ({ page }) => {
  await givePictures(page)
  await newBoard(page)
  await addSquare(page, 8, 'rain')
  await page.getByRole('button', { name: 'Move', exact: true }).click()
  await page.getByRole('button', { name: 'Row 1, column 1, empty' }).click()
  await expect(page.getByRole('button', { name: 'Row 1, column 1, rain' })).toBeVisible()

  await page.getByRole('button', { name: 'Row 3, column 3, empty' }).click()
  await page.getByLabel('Word', { exact: true }).fill('wind')
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByLabel('Columns').selectOption('2')
  await expect(page.getByRole('button', { name: 'Row 1, column 2, wind' })).toBeVisible()
  await page.getByLabel('Rows').selectOption('1')
  await page.getByLabel('Columns').selectOption('1')
  await expect(page.getByText('That size has 1 square, and this board uses 2.')).toBeVisible()
  await expect(page.getByLabel('Columns')).toHaveValue('2')
})

test('a board becomes a one-page PDF', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }))
  await givePictures(page)
  await newBoard(page)
  await addSquare(page, 0, 'rain')
  await page.getByRole('button', { name: 'Done' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Get a PDF to print' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('Weather.pdf')
  const pdf = (await readFile(await download.path())).toString('latin1')
  expect(pdf).toContain('/Count 1')
  // A4, standing up, in points.
  expect(pdf).toContain('/MediaBox [0 0 595.28 841.89]')
})

test('a teacher’s own picture can be used, and other files are refused', async ({ page }) => {
  const { assets } = await sampleContents()
  await givePictures(page)
  await newBoard(page)
  await page.getByRole('button', { name: 'Row 1, column 1, empty' }).click()
  const chooser = page.getByLabel('Use my own picture')
  await chooser.setInputFiles({ name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') })
  await expect(page.getByRole('alert')).toContainText('That file couldn’t be used')
  await chooser.setInputFiles({ name: 'mine.png', mimeType: 'image/png', buffer: Buffer.from(assets[1]!.bytes) })
  await expect(page.getByRole('button', { name: 'Remove the picture' })).toBeVisible()
})
