import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Opens over the page and keeps focus inside. Escape and a press outside both call
 * `onClose`. Focus starts on the element marked `data-focus`, because a dialog opens
 * too late for `autoFocus` to work.
 */
export function Dialog({
  label,
  className = '',
  onClose,
  children,
}: {
  label: string
  className?: string
  onClose: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    const opener = document.activeElement
    element.showModal()
    element.querySelector<HTMLElement>('[data-focus]')?.focus()
    return () => {
      element.close()
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      className={`dialog ${className}`}
      onCancel={(event) => {
        // A search field also sends "cancel" events, which aren't about the dialog.
        if (event.target !== dialog.current) return
        event.preventDefault()
        onClose()
      }}
      onPointerDown={(event) => {
        const box = dialog.current!.getBoundingClientRect()
        const inside =
          event.clientX >= box.left &&
          event.clientX <= box.right &&
          event.clientY >= box.top &&
          event.clientY <= box.bottom
        if (event.target === dialog.current && !inside) onClose()
      }}
    >
      {children}
    </dialog>
  )
}
