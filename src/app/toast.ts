import { useSyncExternalStore } from 'react'

export interface Toast {
  id: number
  message: string
  action?: { label: string; run: () => void }
}

let current: Toast | null = null
let nextId = 1
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(toast: Toast | null) {
  clearTimeout(timer)
  current = toast
  listeners.forEach((listener) => listener())
}

export function showToast(message: string, action?: Toast['action']) {
  set({ id: nextId++, message, action })
  // Longer when there's something to press.
  timer = setTimeout(hideToast, action ? 12_000 : 6_000)
}

export function hideToast() {
  set(null)
}

export function useToast(): Toast | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}

/** Runs something that saves, and tells the teacher plainly if it didn't work. */
export async function attempt<T>(
  work: () => Promise<T>,
  failed: string | ((error: unknown) => string),
): Promise<T | undefined> {
  try {
    return await work()
  } catch (error) {
    console.error(error)
    const message = typeof failed === 'string' ? failed : failed(error)
    showToast(isOutOfSpace(error) ? `${message} This device is out of storage space.` : message)
    return undefined
  }
}

function isOutOfSpace(error: unknown): boolean {
  const { name, inner } = (error ?? {}) as { name?: string; inner?: { name?: string } }
  return name === 'QuotaExceededError' || inner?.name === 'QuotaExceededError'
}
