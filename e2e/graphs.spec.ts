import AxeBuilder from '@axe-core/playwright'
import { expect, test as base, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

/** Fails any test where the page logs an error, breaks the security policy or contacts another site. */
const test = base.extend<{ watched: void }>({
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

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(overflow, 'the page should not scroll sideways').toBeLessThanOrEqual(0)
}

async function makeGroup(page: Page, names: string[]) {
  await page.goto('/#/graphs/new')
  await page.getByLabel('Students').fill(names.join('\n'))
  await page.getByLabel('Skill or measure').fill('Letter sounds')
  await page.getByLabel('Group (optional)').fill('Purple group')
  await page.getByRole('button', { name: /^Make/ }).click()
}

async function addScore(page: Page, score: string, date: string, kind = 'Progress check', label = '') {
  await page.getByRole('button', { name: 'Add a score' }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: kind }).check()
  await dialog.getByLabel('Score', { exact: true }).fill(score)
  await dialog.getByLabel('Date').fill(date)
  await dialog.getByLabel(/Label/).fill(label)
  await dialog.getByRole('button', { name: 'Add score' }).click()
  await expect(dialog).toBeHidden()
}

test('scores for a whole group are entered on one page', async ({ page }) => {
  await makeGroup(page, ['Student A', 'Student B', 'Student C'])
  await expect(page.getByRole('heading', { name: /Purple group/ })).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('link', { name: 'Enter scores' }).click()
  await expect(page.getByRole('status').filter({ hasText: '0 of 3' })).toBeVisible()

  await page.getByLabel(/Student A/).click()
  await page.keyboard.type('12')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel(/Student B/)).toBeFocused()
  await page.keyboard.type('abc')
  await expect(page.getByRole('alert')).toContainText('Not saved')
  await page.getByLabel(/Student B/).fill('15')
  await expect(page.getByText('2 of 3 scores saved')).toBeVisible()
  await expectAccessible(page)

  // Nothing to press: leaving or losing the page keeps every score.
  await page.reload()
  await expect(page.getByLabel(/Student A/)).toHaveValue('12')
  await expect(page.getByLabel(/Student C/)).toHaveValue('')

  await page.getByRole('button', { name: 'Wrong date?' }).click()
  await expectAccessible(page)
  await page.getByLabel('Correct date').fill('2026-10-05')
  await page.getByRole('button', { name: 'Move scores' }).click()
  await expect(page.getByRole('heading', { name: 'Monday 5 October' })).toBeVisible()
  await expect(page.getByLabel(/Student B/)).toHaveValue('15')

  await page.getByLabel('Date').fill('2026-10-12')
  await expect(page.getByLabel(/Student A/)).toHaveValue('')
  await expect(page.getByText('Last time 12, 5 Oct')).toBeVisible()
})

test('a graph shows scores, a goal and a change in teaching, and downloads as a PDF', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }))
  await makeGroup(page, ['Student A'])
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Student A')
  expect(await page.title()).not.toContain('Student')

  await addScore(page, '10', '2026-10-01', 'Benchmark', 'Start')
  await addScore(page, '23', '2026-10-11')
  await page.getByRole('button', { name: 'Set an aimline' }).click()
  await expect(page.getByLabel('Start score')).toHaveValue('10')
  await page.getByLabel('Goal score').fill('30')
  await page.getByLabel('Goal date').fill('2026-09-01')
  await expect(page.getByRole('alert')).toContainText('after the start date')
  await page.getByLabel('Goal date').fill('2026-10-21')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Save aimline' }).click()
  await page.getByRole('button', { name: 'Mark a change' }).click()
  await page.getByLabel(/What changed/).fill('Small group started')
  await page.getByLabel('Date').fill('2026-10-06')
  await page.getByRole('button', { name: 'Add to graph' }).click()

  const graph = page.getByRole('img', { name: /Graph of Letter sounds for Student A, with 2 scores/ })
  await expect(graph).toContainText('Small group started')
  await expect(graph).toContainText('Goal: 30')
  await expect(page.getByText('Latest score: 23 on 11 Oct 2026, 3 above the aimline.')).toBeVisible()
  await expectAccessible(page)

  await page.getByRole('button', { name: 'Delete Progress check, 11 Oct 2026' }).click()
  await expect(page.getByText('Latest score: 10')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Latest score: 23')).toBeVisible()

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PDF' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('Student A, Letter sounds.pdf')
  const pdf = await readFile(await download.path())
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
  expect(pdf.length).toBeGreaterThan(50_000)
})

test('the names and numbers on a graph can be changed', async ({ page }) => {
  await makeGroup(page, ['Student A'])
  await addScore(page, '20', '2026-10-01')
  await page.getByText('Names and numbers on the graph').click()
  const change = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).fill(value)
    await page.keyboard.press('Enter')
  }
  await change('Student', 'Student Z')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Student Z')
  await change('Label up the side', 'Sounds in a minute')
  await change('Highest number up the side', '55')
  const graph = page.getByRole('img', { name: /Student Z/ })
  await expect(graph).toContainText('Sounds in a minute')
  await expect(graph).toContainText('40')
  await change('Lowest number up the side', '60')
  await expect(page.getByRole('alert')).toContainText('below the highest')
  await expectAccessible(page)
})

test('student graphs stay off the home page', async ({ page }) => {
  await makeGroup(page, ['Student A', 'Student B'])
  await expect(page.getByRole('link', { name: 'Student A' })).toBeVisible()
  await page.goto('/#/')
  await expect(page.getByRole('main').getByRole('link', { name: 'Progress graphs 2 graphs' })).toBeVisible()
  await expect(page.getByRole('main')).not.toContainText('Student A')
  await expect(page.getByRole('main').getByRole('link', { name: /Letter sounds/ })).toHaveCount(0)
})

test('a repeated name is explained', async ({ page }) => {
  await page.goto('/#/graphs/new')
  await expectAccessible(page)
  await page.getByLabel('Students').fill('Student A\nstudent a')
  await expect(page.getByRole('alert')).toContainText('listed twice')
})
