import { useEffect, useRef, type ReactNode } from 'react'

/** Covers the whole app until it's removed. Escape, or Back on Android, asks to close it. */
export function FullScreen({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const openedFrom = document.activeElement
    if (!dialog.current?.open) dialog.current?.showModal()
    return () => {
      if (openedFrom instanceof HTMLElement) openedFrom.focus()
    }
  }, [])
  return (
    <dialog ref={dialog} aria-label={label} onClose={onClose} className="story-full-screen">
      {children}
    </dialog>
  )
}
