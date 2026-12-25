import type { Page } from '@playwright/test'
import { expect, expectAccessible, test } from './fixtures.ts'

test.use({
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
})

/** Swaps the microphone for a steady tone, with its volume set by the test. */
async function useTone(page: Page) {
  await page.addInitScript(() => {
    const opened: MediaStreamTrack[] = []
    let gain: GainNode
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext()
      const tone = context.createOscillator()
      gain = context.createGain()
      gain.gain.value = 0.002
      const out = context.createMediaStreamDestination()
      tone.connect(gain).connect(out)
      tone.start()
      opened.push(...out.stream.getTracks())
      return out.stream
    }
    Object.assign(window, {
      setVolume: (volume: number) => (gain.gain.value = volume),
      liveMicrophones: () => opened.filter((track) => track.readyState === 'live').length,
    })
  })
}
const setVolume = (page: Page, volume: number) =>
  page.evaluate((v) => (window as unknown as { setVolume: (v: number) => void }).setVolume(v), volume)
const liveMicrophones = (page: Page) =>
  page.evaluate(() => (window as unknown as { liveMicrophones: () => number }).liveMicrophones())

test('the platypus follows the noise, and the microphone turns off afterwards', async ({ page }) => {
  await useTone(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Noise meter' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Noise meter')
  await expectAccessible(page)

  await page.getByRole('button', { name: 'Start listening' }).click()
  await expect(page.getByText('Just right')).toBeVisible()
  await expectAccessible(page)
  await setVolume(page, 0.5)
  await expect(page.getByText('Too loud')).toBeVisible()
  await expectAccessible(page)

  await page.getByRole('button', { name: 'Adjust' }).click()
  await page.getByLabel('Microphone sensitivity').fill('-24')
  await page.getByText('Table talk').last().click()
  await expect(page.getByText('Too loud')).toBeHidden()
  await expectAccessible(page)

  await setVolume(page, 0)
  await expect(page.getByText('No sound is coming through')).toBeVisible()

  expect(await liveMicrophones(page)).toBe(1)
  await page.getByRole('button', { name: 'Stop' }).click()
  expect(await liveMicrophones(page)).toBe(0)

  // The choices are remembered, and leaving the page turns the microphone off too.
  await page.reload()
  await expect(page.getByLabel('Table talk')).toBeChecked()
  await page.getByRole('button', { name: 'Start listening' }).click()
  await expect(page.getByText('The microphone is on.')).toBeVisible()
  expect(await liveMicrophones(page)).toBe(1)
  await page.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What do you need today?')
  expect(await liveMicrophones(page)).toBe(0)
})

test('the microphone turns off while the page is hidden', async ({ page }) => {
  await useTone(page)
  await page.goto('/#/noise')
  await page.getByRole('button', { name: 'Start listening' }).click()
  await expect(page.getByText('The microphone is on.')).toBeVisible()
  const setVisibility = (state: string) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'visibilityState', { value, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, state)
  await setVisibility('hidden')
  expect(await liveMicrophones(page)).toBe(0)
  await setVisibility('visible')
  await expect.poll(() => liveMicrophones(page)).toBe(1)
  await expect(page.getByText('The microphone is on.')).toBeVisible()
})

test('the site’s own headers let the browser open the microphone', async ({ page }) => {
  await page.goto('/#/noise')
  await page.getByRole('button', { name: 'Start listening' }).click()
  await expect(page.getByText('The microphone is on.')).toBeVisible()
})

test('a refused microphone is explained', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotAllowedError'))
  })
  await page.goto('/#/noise')
  await page.getByRole('button', { name: 'Start listening' }).click()
  await expect(page.getByRole('alert')).toContainText('didn’t allow the microphone')
  await expectAccessible(page)
})
