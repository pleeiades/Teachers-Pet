import type { Locator, Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { samplePdf } from '../tests/samplePdf.ts'
import { expect, expectAccessible, givePictures, test } from './fixtures.ts'

const pdf = (name: string, pages: string[]) => ({ name, mimeType: 'application/pdf', buffer: samplePdf(pages) })
const key = (page: Page | Locator, name: string) => page.getByRole('button', { name, exact: true })
const sheet = (page: Page, number = 1) => page.locator('.sheet', { has: page.getByAltText(`Worksheet page ${number}`) })
const placed = (page: Page, symbol: string) => sheet(page).getByRole('button', { name: new RegExp(`^${symbol},`) })

async function openWorksheet(page: Page, pages = ['7 + 5 ='], setUp?: (dialog: Locator) => Promise<void>) {
  await page.goto('/#/worksheets')
  await page.getByRole('button', { name: 'New worksheet' }).click()
  await page.getByLabel('Choose a PDF or photo').setInputFiles(pdf('Adding_to_20.pdf', pages))
  await expect(page.getByAltText('Worksheet page 1')).toBeVisible()
  if (setUp) await setUp(page.getByRole('dialog'))
  await page.getByRole('button', { name: 'Start' }).click()
}

async function choose(page: Page, action: string) {
  await key(page, 'More').click()
  await key(page, action).click()
}

/** How many dark pixels something has, because a drawing can be in the page and still not be painted. */
async function ink(page: Page, target: Locator) {
  const picture = (await target.screenshot()).toString('base64')
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0))
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
    // The edges are left out, so a key's border doesn't count.
    const [width, height] = [Math.floor(bitmap.width * 0.6), Math.floor(bitmap.height * 0.6)]
    const pen = new OffscreenCanvas(width, height).getContext('2d')!
    pen.drawImage(bitmap, -bitmap.width * 0.2, -bitmap.height * 0.2)
    const { data } = pen.getImageData(0, 0, width, height)
    return data.filter((value, index) => index % 4 === 1 && value < 140).length
  }, picture)
}

async function reopen(page: Page) {
  await page.getByRole('link', { name: 'Back to Fill-in worksheets' }).click()
  await page.getByRole('link', { name: 'Adding to 20' }).click()
}

/** A point on the page, given as shares of its width and height. */
async function pointOn(target: Locator, x: number, y: number) {
  const box = (await target.boundingBox())!
  return { x: box.x + box.width * x, y: box.y + box.height * y }
}

/** Drags with a real finger on touch screens, and the mouse elsewhere. */
async function drag(page: Page, touch: boolean, from: { x: number; y: number }, to: { x: number; y: number }) {
  const steps = [0.25, 0.5, 0.75, 1].map((t) => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }))
  if (!touch) {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (const point of steps) await page.mouse.move(point.x, point.y)
    await page.mouse.up()
    return
  }
  const session = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  await send('touchStart', [from])
  for (const point of steps) await send('touchMove', [point])
  await send('touchEnd', [])
}

async function shareOf(mark: Locator) {
  const [, x, y] = /(\d+)% across and (\d+)% down/.exec((await mark.getAttribute('aria-label'))!)!
  return { x: Number(x), y: Number(y) }
}

test('numbers can be dragged on, moved, thrown away and brought back', async ({ page, hasTouch }) => {
  await openWorksheet(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Adding to 20')
  await drag(page, hasTouch, await pointOn(key(page, '1'), 0.5, 0.5), await pointOn(sheet(page), 0.4, 0.4))
  await expect(placed(page, '1')).toHaveCount(1)
  const first = await shareOf(placed(page, '1'))
  expect(first.x).toBe(40)
  // It lands where it's seen, which is above a finger.
  if (hasTouch) expect(first.y).toBeLessThan(40)
  else expect(first.y).toBe(40)

  await drag(page, hasTouch, await pointOn(placed(page, '1'), 0.5, 0.5), await pointOn(sheet(page), 0.2, 0.3))
  await expect.poll(async () => (await shareOf(placed(page, '1'))).x).toBe(20)
  await expect(placed(page, '1')).toHaveAttribute('aria-pressed', 'true')
  await expectAccessible(page)

  const bin = await pointOn(key(page, 'Remove'), 0.5, 0.8)
  await drag(page, hasTouch, await pointOn(placed(page, '1'), 0.5, 0.5), { ...bin, y: hasTouch ? bin.y + 30 : bin.y })
  await expect(placed(page, '1')).toHaveCount(0)
  await key(page, 'Undo').click()
  await expect(placed(page, '1')).toHaveCount(1)

  await reopen(page)
  await expect(placed(page, '1')).toHaveCount(1)
})

test('numbers can be tapped into place at a chosen size', async ({ page }) => {
  await openWorksheet(page)
  const box = (await sheet(page).boundingBox())!
  const tapAt = (x: number, y: number) => sheet(page).click({ position: { x: box.width * x, y: box.height * y } })
  await key(page, '1').click()
  await expect(page.getByText('Tap the page where 1 goes.')).toBeVisible()
  await tapAt(0.4, 0.2)
  await key(page, 'L, large').click()
  await key(page, 'times').click()
  await tapAt(0.6, 0.2)
  await tapAt(0.6, 0.4)
  await expect(sheet(page).locator('.mark')).toHaveCount(2)
  const heightOf = async (symbol: string) => (await placed(page, symbol).locator('svg').boundingBox())!.height
  expect((await heightOf('times')) / (await heightOf('1'))).toBeCloseTo(12 / 8.5, 1)

  await tapAt(0.4, 0.2)
  await key(page, 'Remove').click()
  await expect(placed(page, '1')).toHaveCount(0)
  await reopen(page)
  await expect(placed(page, 'times')).toHaveCount(1)
  await expect(key(page, 'L, large')).toHaveAttribute('aria-pressed', 'true')
})

test('letters, words and ticks can be placed in a chosen font and colour', async ({ page, hasTouch }) => {
  await openWorksheet(page, ['The cat sat.'], async (dialog) => {
    // Each choice shows once it's saved, so these are clicked instead of checked.
    for (const name of [/^Letters/, /^Words/, /^Ticks/, /^Maths/]) await dialog.getByRole('checkbox', { name }).click()
    await dialog.getByLabel('Words, with a comma').fill('solid, liquid, evaporation')
    await dialog.getByText('Comic').click()
    await dialog.getByText('Green').click()
    await expectAccessible(page)
  })
  const box = (await sheet(page).boundingBox())!
  const tapAt = (x: number, y: number) => sheet(page).click({ position: { x: box.width * x, y: box.height * y } })

  await expect(key(page, 'Maths')).toHaveCount(0)
  for (const letter of ['a', 'm', 'w']) expect(await ink(page, key(page, letter)), letter).toBeGreaterThan(15)
  await key(page, 'c').click()
  await tapAt(0.2, 0.2)
  await key(page, 'Capitals').click()
  await key(page, 'capital C').click()
  await tapAt(0.3, 0.2)
  await expectAccessible(page)

  await key(page, 'Words').click()
  await drag(page, hasTouch, await pointOn(key(page, 'evaporation'), 0.5, 0.5), await pointOn(sheet(page), 0.5, 0.4))
  await expect(placed(page, 'evaporation')).toHaveCount(1)
  const word = placed(page, 'evaporation')
  await expect(word).toHaveCSS('color', 'rgb(28, 107, 52)')
  expect(await ink(page, word)).toBeGreaterThan(50)
  // A word can be picked up from either end.
  const { width } = (await word.boundingBox())!
  expect(width).toBeGreaterThan(80)
  const end = await pointOn(word, 0.92, 0.5)
  await page.mouse.click(end.x, end.y)
  await expect(word).toHaveAttribute('aria-pressed', 'true')

  await key(page, 'Ticks').click()
  await key(page, 'circle').click()
  await tapAt(0.2, 0.3)
  await expect(placed(page, 'circle')).toHaveCount(1)

  await choose(page, 'Keypads, font and colour')
  await page.getByRole('dialog').getByText('Red').click()
  await key(page, 'Done').click()
  await expect(word).toHaveCSS('color', 'rgb(179, 38, 30)')

  await reopen(page)
  await expect(sheet(page).locator('.mark')).toHaveCount(4)
  await expect(placed(page, 'c')).toHaveCSS('color', 'rgb(179, 38, 30)')
  // Answers can spell a name, so they stay off the home page and out of the tab.
  await expect(page).toHaveTitle('Worksheet | Teacher’s Pet')
  await page.goto('/#/')
  await expect(page.getByRole('main').getByRole('link', { name: 'Fill-in worksheets 1 worksheet' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Adding to 20/ })).toHaveCount(0)
})

test('ALD symbols can be chosen, dragged on, saved and printed', async ({ page, hasTouch }) => {
  await givePictures(page)
  await page.goto('/#/boards')
  await page.getByRole('button', { name: 'New board' }).click()
  await page.getByRole('button', { name: 'Row 1, column 1, empty' }).click()
  await page.getByLabel('Word', { exact: true }).fill('apple')
  const first = page.getByRole('list', { name: 'Pictures' }).getByRole('button').first()
  await expect(first).toHaveText(/apple/)
  await first.click()
  await expect(page.getByRole('button', { name: 'Remove the picture' })).toBeVisible()

  await openWorksheet(page, ['Match the picture.'], async (dialog) => {
    await dialog.getByRole('checkbox', { name: /^Pictures/ }).click()
    await dialog.getByRole('button', { name: 'Choose pictures' }).click()
    const chooser = page.getByRole('dialog', { name: 'Choose pictures' })
    await chooser.getByRole('button', { name: 'Add this board’s pictures' }).click()
    await expect(chooser.getByRole('button', { name: 'Take off apple' })).toBeVisible()
    await chooser.getByRole('button', { name: 'Take off apple' }).click()
    await chooser.getByLabel('Find a picture').fill('dog')
    await chooser.getByRole('button', { name: 'dog', exact: true }).first().click()
    await expect(chooser.getByRole('button', { name: 'Take off dog' })).toBeVisible()
    await expectAccessible(page)
    await key(chooser, 'Done').click()
  })

  await key(page, 'Pictures').click()
  await expectAccessible(page)
  await drag(page, hasTouch, await pointOn(key(page, 'dog picture'), 0.5, 0.5), await pointOn(sheet(page), 0.4, 0.4))
  await expect(placed(page, 'dog picture')).toHaveCount(1)
  await reopen(page)
  const dog = placed(page, 'dog picture')
  expect(await ink(page, dog.locator('img'))).toBeGreaterThan(200)

  // Every picture has to be ready before the print window opens.
  await page.evaluate(() => {
    window.print = () => {
      const pictures = [...document.querySelectorAll<HTMLImageElement>('.print-pages img')]
      document.title = `Printed ${pictures.filter((each) => each.complete && each.naturalWidth > 0).length}`
    }
  })
  await key(page, 'Print').click()
  await expect(page).toHaveTitle('Printed 2')
  await expect(page.locator('.print-credit')).toContainText('ARASAAC')
})

test('the keyboard can place, move and remove numbers', async ({ page }) => {
  await openWorksheet(page)
  await key(page, '4').focus()
  await page.keyboard.press('Enter')
  await expect(placed(page, '4')).toBeFocused()
  const before = await shareOf(placed(page, '4'))
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft')
  await expect.poll(async () => (await shareOf(placed(page, '4'))).x).toBe(before.x - 5)
  await expect(placed(page, '4')).toBeFocused()
  await key(page, 'Undo').click()
  await expect.poll(async () => (await shareOf(placed(page, '4'))).x).toBe(before.x)
  await placed(page, '4').focus()
  await page.keyboard.press('Delete')
  await expect(placed(page, '4')).toHaveCount(0)
})

test('every page prints and saves as a PDF', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium can print to a file.')
  await page.addInitScript(() => {
    // The system share sheet can't be driven by a test, so use the download instead.
    Object.defineProperty(navigator, 'canShare', { value: undefined })
    window.print = () => {
      document.body.dataset.printed = String(Number(document.body.dataset.printed ?? 0) + 1)
    }
  })
  await openWorksheet(page, ['7 + 5 =', '9 + 8 ='])
  await key(page, 'Next page').click()
  await expect(page.getByText('Page 2 of 2')).toBeVisible()
  await key(page, '8').click()
  await sheet(page, 2).click()

  await key(page, 'Print').click()
  await expect(page.locator('body')).toHaveAttribute('data-printed', '1')
  const printed = await page.pdf({ preferCSSPageSize: true })
  expect(countPages(printed)).toBe(2)

  await key(page, 'More').click()
  await expectAccessible(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save as PDF' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('Adding to 20.pdf')
  const saved = await readFile(await download.path())
  expect(countPages(saved)).toBe(2)

  // The saved PDF opens as a worksheet too, which shows that it can be read.
  await key(page, 'More').click()
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Add pages' }).click()])
  await picker.setFiles({ name: 'more.pdf', mimeType: 'application/pdf', buffer: saved })
  await expect(page.getByText('Page 3 of 4')).toBeVisible()
  await expect(page.locator('body'), 'later changes must not print again').toHaveAttribute('data-printed', '1')
})

const countPages = (file: Buffer) => file.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g)?.length

test('a photo can be used and turned, and its numbers turn with it', async ({ page }) => {
  await page.goto('/#/worksheets')
  await page.getByRole('button', { name: 'New worksheet' }).click()
  await expectAccessible(page)
  const photo = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 400, height: 300 })
    canvas.getContext('2d')!.fillRect(0, 0, 200, 300)
    return canvas.toDataURL('image/jpeg').split(',')[1]!
  })
  await page
    .getByLabel('Choose a PDF or photo')
    .setInputFiles({ name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(photo, 'base64') })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Worksheet, /)
  await key(page, 'Start').click()
  const box = (await sheet(page).boundingBox())!
  expect(box.width).toBeGreaterThan(box.height)
  await key(page, '3').click()
  await sheet(page).click({ position: { x: box.width * 0.25, y: box.height * 0.3 } })
  await choose(page, 'Turn this page')
  await expect.poll(async () => shareOf(placed(page, '3'))).toEqual({ x: 70, y: 25 })
  const turned = (await sheet(page).boundingBox())!
  expect(turned.height).toBeGreaterThan(turned.width)
})

test('a file that can’t be used is explained', async ({ page }) => {
  await page.goto('/#/worksheets')
  await page.getByRole('button', { name: 'New worksheet' }).click()
  const chooser = page.getByLabel('Choose a PDF or photo')
  await chooser.setInputFiles({ name: 'sums.docx', mimeType: 'application/zip', buffer: Buffer.from('PK\x03\x04 made up') })
  await expect(page.getByRole('alert')).toContainText('save it as a PDF first')
  await chooser.setInputFiles({ name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 cut short') })
  await expect(page.getByRole('alert')).toContainText('couldn’t be opened')
  await expectAccessible(page)

  // Starting again returns to the same empty worksheet instead of adding another.
  await page.getByRole('link', { name: 'Back to Fill-in worksheets' }).click()
  await page.getByRole('button', { name: 'New worksheet' }).click()
  await page.getByRole('link', { name: 'Back to Fill-in worksheets' }).click()
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
})

test('a PDF opens without internet', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload()
  await context.setOffline(true)
  await openWorksheet(page)
})
