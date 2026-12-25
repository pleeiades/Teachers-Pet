import AxeBuilder from '@axe-core/playwright'
import { expect, test as base, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { pack } from '../src/backup/contents.ts'
import { makeBackupKey, seal } from '../src/backup/format.ts'
import { sampleContents } from '../tests/sample.ts'

const SECRET = 'maple rocket tidy lantern'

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

async function sampleFile() {
  const sealed = await seal(pack(await sampleContents()), await makeBackupKey(SECRET))
  return {
    name: 'sample.tpbackup',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(await sealed.arrayBuffer()),
  }
}

async function restoreSample(page: Page) {
  await page.goto('/#/backup')
  await page.getByLabel('Choose backup file').setInputFiles(await sampleFile())
  await page.getByLabel(/Secret words for/).fill(SECRET)
  await page.getByRole('button', { name: 'Open backup' }).click()
  await expect(page.getByText('5 pieces of work to add')).toBeVisible()
  await page.getByRole('button', { name: 'Restore this backup' }).click()
  await expect(page.getByText('Restored 5 pieces of work.')).toBeVisible()
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(overflow, 'the page should not scroll sideways').toBeLessThanOrEqual(0)
}

test('a new teacher sees an empty home page', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What do you need today?')
  await expect(page.getByRole('main').getByRole('link', { name: 'ALD boards Empty' })).toBeVisible()
  await expectAccessible(page)
})

test('restored work appears on the home page and in its tool', async ({ page }) => {
  await restoreSample(page)
  await expectAccessible(page)
  await page.getByRole('link', { name: 'See my work' }).click()
  await expect(page.getByRole('link', { name: /Weather words/ })).toBeVisible()
  await expectAccessible(page)

  await page.getByRole('link', { name: 'ALD boards 2 boards' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ALD boards')
  await expectAccessible(page)

  const actions = page.getByRole('group', { name: 'Actions for Weather words' })
  await actions.getByRole('button', { name: 'Rename' }).click()
  await page.getByLabel('New name for Weather words').fill('Spring weather')
  await page.getByRole('button', { name: 'Save name' }).click()
  await page
    .getByRole('group', { name: 'Actions for Spring weather' })
    .getByRole('button', { name: 'Delete' })
    .click()
  await expect(page.getByRole('link', { name: 'Spring weather' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('link', { name: 'Spring weather' })).toBeVisible()
})

test('a backup can be made and opened again', async ({ page }) => {
  // The system share sheet can't be driven by a test, so use the download instead.
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }))
  await restoreSample(page)
  await page.reload()

  const words = (await page.getByTestId('secret-words').textContent())!
  const [first] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /written them down/ }).click(),
  ])
  expect(first.suggestedFilename()).toMatch(/^teachers-pet-backup-\d{4}-\d{2}-\d{2}\.tpbackup$/)
  await expect(page.getByText('Backup saved as')).toBeVisible()
  await expectAccessible(page)

  // The next one needs no words, because the device remembers the key.
  await page.reload()
  const [second] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save backup' }).click(),
  ])
  await page.getByLabel('Choose backup file').setInputFiles({
    name: 'second.tpbackup',
    mimeType: 'application/octet-stream',
    buffer: await readFile(await second.path()),
  })
  await page.getByLabel(/Secret words for/).fill(words)
  await page.getByRole('button', { name: 'Open backup' }).click()
  await expect(page.getByText('5 already on this device')).toBeVisible()
})

test('a wrong file or wrong words are explained', async ({ page }) => {
  await page.goto('/#/backup')
  const chooser = page.getByLabel('Choose backup file')
  await chooser.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') })
  await expect(page.getByRole('alert')).toContainText('isn’t a Teacher’s Pet backup')
  await chooser.setInputFiles(await sampleFile())
  await page.getByLabel(/Secret words for/).fill('wrong words entirely')
  await page.getByRole('button', { name: 'Open backup' }).click()
  await expect(page.getByRole('alert')).toContainText('Those words don’t open this file')
})

test('the app opens and keeps its work without internet', async ({ page, context }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }))
  await restoreSample(page)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await page.goto('/#/graphs')
  await expect(page.getByText('Oral reading, Term 4. Latest 31')).toBeVisible()
  await page.getByRole('link', { name: 'Sample Student' }).click()
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PDF' }).click()])
})

test('the server sends the security policy', async ({ request }) => {
  const policy = (await request.get('/')).headers()['content-security-policy']
  expect(policy).toContain("default-src 'none'")
  expect(policy).toContain("connect-src 'self'")
  expect(policy).not.toContain('unsafe')
})

test('a teacher can send feedback, and only what they typed is sent', async ({ page }) => {
  await restoreSample(page)
  const sent: unknown[] = []
  let status = 202
  await page.route('/api/feedback', (route) => {
    sent.push(route.request().postDataJSON())
    // Browsers log a failed request as an error, so a failure is an unexpected success here.
    return route.fulfill({ status })
  })
  await page.getByRole('link', { name: 'Send an idea or a problem' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Send an idea or a problem')
  await expectAccessible(page)

  const box = page.getByLabel('Your message')
  const send = page.getByRole('button', { name: 'Send', exact: true })
  await send.click()
  await expect(page.getByRole('alert')).toContainText('Write a message first')

  await box.fill('Sample Student needs bigger symbols')
  await send.click()
  await expect(page.getByRole('alert')).toContainText('This may name a student: Sample Student')
  await expectAccessible(page)
  expect(sent).toEqual([])

  await box.fill('A student needs bigger symbols')
  await page.getByLabel('Which part is it about?').selectOption('ALD boards')
  status = 200
  await send.click()
  await expect(page.getByRole('alert')).toContainText('couldn’t be sent')
  await expect(box).toHaveValue('A student needs bigger symbols')

  status = 202
  await send.click()
  await expect(page.getByRole('heading', { name: 'Thank you, it’s been sent' })).toBeVisible()
  await expectAccessible(page)
  expect(sent.at(-1)).toEqual({ type: 'idea', about: 'board', text: 'A student needs bigger symbols' })
})
