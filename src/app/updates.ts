import { useSyncExternalStore } from 'react'

let waiting: ServiceWorker | null = null
const listeners = new Set<() => void>()

function setWaiting(worker: ServiceWorker | null) {
  waiting = worker
  listeners.forEach((listener) => listener())
}

/** Keeps the app available offline and watches for new versions. */
export async function registerServiceWorker(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  try {
    const registration = await navigator.serviceWorker.register('/sw.js')
    if (registration.waiting) setWaiting(registration.waiting)
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing
      worker?.addEventListener('statechange', () => {
        // With no controller this is the first visit, not an update.
        if (worker.state === 'installed' && navigator.serviceWorker.controller) setWaiting(worker)
      })
    })
  } catch (error) {
    console.error('The app will need internet to open.', error)
  }
}

/** Only ever called by the teacher, so a reload can't interrupt their work. */
export function switchToNewVersion() {
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  waiting?.postMessage('use-new-version')
}

export function useUpdateReady(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => waiting !== null,
  )
}
