/** `unknown` covers browsers that can't say. */
export type Protection = 'protected' | 'at-risk' | 'unknown'

export async function getProtection(): Promise<Protection> {
  if (!globalThis.navigator?.storage?.persisted) return 'unknown'
  return (await navigator.storage.persisted()) ? 'protected' : 'at-risk'
}

/**
 * Asks the browser not to clear saved work on its own. Called once there is work
 * to protect, because some browsers show the teacher a question.
 */
export async function protectStorage(): Promise<Protection> {
  if (!globalThis.navigator?.storage?.persist) return 'unknown'
  try {
    if (await navigator.storage.persisted()) return 'protected'
    return (await navigator.storage.persist()) ? 'protected' : 'at-risk'
  } catch {
    return 'unknown'
  }
}

/** True when the app was opened from the Home Screen or dock, not a browser tab. */
export function isInstalled(): boolean {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true
  )
}

/** Safari can delete a site's saved work after seven days of use without a visit. */
export function isSafari(): boolean {
  const agent = navigator.userAgent
  const isAppleTouch = /iPhone|iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)
  return isAppleTouch || (/Safari\//.test(agent) && !/Chrome|Chromium|Android|Edg/.test(agent))
}
