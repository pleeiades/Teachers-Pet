import { useEffect } from 'react'

/** Keeps the screen from sleeping while `active`. Browsers that can't do it carry on as normal. */
export function useStayAwake(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let finished = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const granted = await navigator.wakeLock.request('screen')
        if (finished) void granted.release()
        else lock = granted
      } catch {
        // Refused, usually because the battery is low. The device's own sleep setting applies.
      }
    }
    // The browser drops the lock whenever the page is hidden, so ask again on return.
    const onVisible = () => void ask()
    void ask()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      finished = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release()
    }
  }, [active])
}
