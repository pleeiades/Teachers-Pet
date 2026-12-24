import { hideToast, useToast } from './toast.ts'

export function ToastBar() {
  const toast = useToast()
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 flex justify-center px-4 md:bottom-6"
    >
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-auto flex max-w-lg items-center gap-2 rounded-lg bg-ink py-1 pr-2 pl-4 text-white"
        >
          <span className="py-2 wrap-anywhere">{toast.message}</span>
          <button
            className="min-h-11 shrink-0 rounded px-3 font-semibold underline underline-offset-4 focus-visible:outline-white"
            onClick={() => {
              hideToast()
              toast.action?.run()
            }}
          >
            {toast.action?.label ?? 'Close'}
          </button>
        </div>
      )}
    </div>
  )
}
