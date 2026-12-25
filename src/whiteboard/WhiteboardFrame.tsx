import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { PageTitle } from '../app/Page.tsx'

/** Hides the app's own frame and gives the whole window to one screen, with a slim bar across the top. */
export function WhiteboardFrame({
  title,
  actions,
  canFill = true,
  children,
}: {
  title: string
  /** Extra buttons for the bar, beside "Fill the screen". */
  actions?: ReactNode
  /** Set to false to hold back the "Fill the screen" button for now. */
  canFill?: boolean
  children: ReactNode
}) {
  return (
    <div className="full-screen flex flex-col bg-room pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      <div className="flex items-center gap-3 border-b border-line bg-paper px-3 py-1.5 md:px-5">
        <a href="#/" className="button button-small">
          Home
        </a>
        <PageTitle tab={`${title} | Teacher’s Pet`} className="min-w-0 flex-1 truncate text-lg! md:text-xl!">
          {title}
        </PageTitle>
        {actions}
        {canFill && <FillScreenButton />}
      </div>
      <div className="relative min-h-0 flex-1 overflow-auto">{children}</div>
    </div>
  )
}

function subscribe(onChange: () => void) {
  document.addEventListener('fullscreenchange', onChange)
  return () => document.removeEventListener('fullscreenchange', onChange)
}

function FillScreenButton() {
  const filled = useSyncExternalStore(subscribe, () => Boolean(document.fullscreenElement))
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    },
    [],
  )
  // iPhones only let videos fill the screen.
  if (!document.fullscreenEnabled) return null
  const toggle = () =>
    // A refusal needs no message: the page simply stays the size it was.
    (filled ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})
  return (
    <button className="button button-small whitespace-nowrap" onClick={() => void toggle()}>
      {filled ? 'Exit full screen' : 'Fill the screen'}
    </button>
  )
}
