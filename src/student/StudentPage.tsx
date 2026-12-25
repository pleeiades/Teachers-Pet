import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { itemHref, toolHref } from '../app/router.ts'
import { getItem } from '../storage/items.ts'
import type { Tool } from '../tools/registry.ts'
import { LeaveButton } from './LeaveButton.tsx'

/**
 * A full-screen page for a student: the work, and one button that takes a
 * press-and-hold to leave. This keeps a child from wandering off by accident.
 * Guided Access or app pinning is what really holds a device in one app.
 */
export function StudentPage({ tool, id }: { tool: Tool; id: string }) {
  const item = useLiveQuery(async () => (await getItem(id)) ?? null, [id])
  const ready = item?.kind === tool.kind && tool.StudentView !== undefined
  useBackGuard(ready)

  useEffect(() => {
    document.title = 'Teacher’s Pet'
  }, [])

  if (item === undefined) return null
  if (!ready || !tool.StudentView) {
    return (
      <main className="mx-auto max-w-xl px-5 py-16">
        <h1 className="text-3xl font-bold">This {tool.noun} isn’t on this device</h1>
        <a href={toolHref(tool)} className="button mt-6">
          Back to {tool.name}
        </a>
      </main>
    )
  }
  return (
    <main
      className="fixed inset-0 touch-manipulation bg-room pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)] pl-[max(0.5rem,env(safe-area-inset-left))] select-none [-webkit-touch-callout:none]"
      onContextMenu={(event) => event.preventDefault()}
    >
      <h1 className="sr-only">{item.title}</h1>
      <tool.StudentView item={item} />
      <div className="absolute right-[max(0.5rem,env(safe-area-inset-right))] bottom-[calc(0.25rem+env(safe-area-inset-bottom))]">
        <LeaveButton onLeave={() => leave(itemHref(tool, id))} />
      </div>
    </main>
  )
}

const guarded = () => (history.state as { studentGuard?: boolean } | null)?.studentGuard === true

let leaving = false

/**
 * Adds a spare step to the browser's history, so Back or an edge swipe lands on this page again.
 * On a slow device, a reload straight after Back can lose the spare step but keep its mark. Back then
 * reaches the teacher's page, so a second check returns to this one.
 */
function useBackGuard(on: boolean) {
  const [address] = useState(() => location.href)
  useEffect(() => {
    if (!on) return
    leaving = false
    const guard = () => {
      if (leaving) return
      if (location.href !== address) location.assign(address)
      else if (!guarded()) history.pushState({ studentGuard: true }, '')
    }
    guard()
    addEventListener('popstate', guard)
    return () => removeEventListener('popstate', guard)
  }, [on, address])
}

/** Replaces both steps, so the teacher's own Back button doesn't return to the student's page. */
function leave(href: string) {
  leaving = true
  if (!guarded()) return location.replace(href)
  const address = location.href
  const open = () => {
    // Without the spare step, this is already the teacher's page before it, which must stay.
    if (location.href === address) location.replace(href)
    else location.assign(href)
  }
  addEventListener('popstate', open, { once: true })
  history.back()
}
