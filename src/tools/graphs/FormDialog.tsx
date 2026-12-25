import { useEffect, useId, useRef, type ReactNode, type SubmitEvent } from 'react'

interface Props {
  title: string
  submitLabel: string
  onSubmit: () => void
  onClose: () => void
  children: ReactNode
}

/** The browser's own dialog, which keeps focus inside and closes with Escape. */
export function FormDialog({ title, submitLabel, onSubmit, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-xl bg-paper p-5 text-ink backdrop:bg-ink/60 md:p-7"
    >
      <h2 id={heading} className="text-2xl font-bold">
        {title}
      </h2>
      <form onSubmit={submit} className="mt-5 grid gap-5">
        {children}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" className="button flex-1 sm:flex-none" onClick={onClose}>
            Cancel
          </button>
          <button className="button button-main flex-1 sm:flex-none">{submitLabel}</button>
        </div>
      </form>
    </dialog>
  )
}
