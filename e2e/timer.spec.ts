import type { Page } from '@playwright/test'
import { expect, expectAccessible, test } from './fixtures.ts'

async function openTimer(page: Page) {
  await page.clock.install()
  await page.goto('/')
  await page.getByRole('link', { name: /^Visual timer/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Visual timer')
}

test('a class watches a timer to its end', async ({ page }) => {
  await openTimer(page)
  await expectAccessible(page)
  await page.getByText('5', { exact: true }).click()
  await page.getByRole('button', { name: '1 minute less' }).click()
  await page.getByLabel('Doing now').fill('Writing')
  await page.getByLabel('What’s next').fill('Lunch')
  await page.getByRole('button', { name: 'Start 4 minutes' }).click()

  await expect(page.getByRole('timer')).toHaveText('4 min')
  await expect(page.getByText('Writing')).toBeVisible()
  await expectAccessible(page)

  await page.clock.runFor('01:30')
  await expect(page.getByRole('timer')).toHaveText('3 min')
  await expect(page.getByText('Nearly finished')).toHaveCount(0)

  await page.clock.runFor('01:35')
  await expect(page.getByText('Nearly finished')).toBeVisible()
  await expect(page.getByRole('timer')).toHaveText('Less than 1 min')

  await page.clock.runFor('01:00')
  await expect(page.getByText('Time to finish')).toBeVisible()
  await expect(page.getByText('Next: Lunch')).toBeVisible()
  await expectAccessible(page)

  await page.getByRole('button', { name: '1 more minute' }).click()
  await expect(page.getByRole('timer')).toHaveText('1 min')
})

test('a timer survives a pause, a reload, another page and a mistaken Stop', async ({ page }) => {
  await openTimer(page)
  await page.getByText('Blocks').click()
  await page.getByText('Minutes and seconds').click()
  await page.getByRole('button', { name: 'Start 10 minutes' }).click()
  await page.clock.runFor('02:00')
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByText('Paused')).toBeVisible()
  const left = (await page.getByRole('timer').textContent())!
  await page.clock.runFor('05:00')
  await expect(page.getByRole('timer')).toHaveText(left)

  await page.reload()
  await expect(page.getByRole('timer')).toHaveText(left)
  await page.getByRole('button', { name: 'Carry on' }).click()

  await page.getByRole('link', { name: 'Home' }).click()
  await page.clock.runFor('03:00')
  await page.getByRole('link', { name: /^Visual timer/ }).click()
  await expect(page.getByRole('timer')).toHaveText(/^[45]:/)

  await page.getByRole('button', { name: 'Stop' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('timer')).toHaveText(/^[45]:/)

  // The next timer starts from the same choices.
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByRole('radio', { name: 'Blocks' })).toBeChecked()
})

for (const picture of ['Echidna', 'Sunset']) {
  test(`the ${picture.toLowerCase()} timer runs to its own ending`, async ({ page }) => {
    await openTimer(page)
    await page.getByText(picture, { exact: true }).click()
    await expectAccessible(page)
    await page.getByRole('button', { name: 'Start 10 minutes' }).click()
    await page.clock.runFor('09:00')
    await expect(page.getByText('Nearly finished')).toBeVisible()
    await page.clock.runFor('01:01')
    await expect(page.getByText('Time to finish')).toBeVisible()
    await expectAccessible(page)
  })
}
