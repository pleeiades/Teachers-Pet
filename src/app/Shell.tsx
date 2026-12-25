import type { ReactNode } from 'react'
import { useBackupStatus } from '../backup/status.ts'
import { TOOLS } from '../tools/registry.ts'
import { toolHref, type Route } from './router.ts'
import { isTestSite } from './site.ts'
import { ToastBar } from './ToastBar.tsx'
import { switchToNewVersion, useUpdateReady } from './updates.ts'

export function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const openTool = route.page === 'tool' || route.page === 'item' ? route.tool : null
  return (
    <div className="flex min-h-dvh flex-col pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0">
      <header className="shell-frame border-b border-line bg-paper pt-[env(safe-area-inset-top)]">
        {isTestSite() && (
          <p className="bg-sunshine px-4 py-2 text-center font-semibold">
            Test site. Please use made-up names and work only.
          </p>
        )}
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 md:px-8">
          <a href="#/" className="flex min-h-14 items-center gap-2.5 text-lg font-bold whitespace-nowrap">
            <img src="/icon.svg" alt="" className="size-8 rounded-md" />
            Teacher’s Pet
          </a>
          <nav aria-label="Tools" className="hidden gap-1 md:flex">
            {TOOLS.map((tool) => (
              <a
                key={tool.kind}
                href={toolHref(tool)}
                aria-current={tool === openTool ? 'page' : undefined}
                className="flex min-h-14 items-center border-b-4 border-transparent px-3 pt-1 whitespace-nowrap hover:bg-room aria-[current]:border-(--tool) aria-[current]:font-semibold"
                style={{ '--tool': tool.colour }}
              >
                <span className="xl:hidden">{tool.shortName}</span>
                <span className="hidden xl:inline">{tool.name}</span>
              </a>
            ))}
          </nav>
          <BackupLink current={route.page === 'backup'} />
        </div>
      </header>
      <UpdateBar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8 md:py-12">{children}</main>
      <footer className="shell-frame mx-auto w-full max-w-6xl px-4 pb-8 text-sm text-quiet md:px-8">
        <div className="mb-2 flex flex-wrap gap-x-6 text-base text-ink">
          <a href="#/feedback" className="link flex min-h-11 items-center">
            Send an idea or a problem
          </a>
          <a href="#/privacy" className="link flex min-h-11 items-center">
            Privacy
          </a>
        </div>
        Pictograms by Sergio Palao for{' '}
        <a className="link" href="https://arasaac.org" target="_blank" rel="noreferrer">
          ARASAAC
        </a>
        , property of the Government of Aragón, shared under{' '}
        <a
          className="link"
          href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY-NC-SA
        </a>
        .
      </footer>
      <BottomBar route={route} />
      <ToastBar />
    </div>
  )
}

function BackupLink({ current }: { current: boolean }) {
  const status = useBackupStatus()
  return (
    <a
      href="#/backup"
      aria-current={current ? 'page' : undefined}
      className="ml-auto flex min-h-14 items-center gap-2 px-2 font-semibold whitespace-nowrap underline-offset-4 hover:underline aria-[current]:underline"
    >
      {status?.due && <span className="size-3 rounded-full bg-alert" />}
      {status?.due ? 'Backup due' : 'Backup'}
    </a>
  )
}

function BottomBar({ route }: { route: Route }) {
  const openTool = route.page === 'tool' || route.page === 'item' ? route.tool : null
  const tabs = [
    { href: '#/', label: 'Home', colour: 'var(--color-ink)', open: route.page === 'home' },
    ...TOOLS.map((tool) => ({
      href: toolHref(tool),
      label: tool.shortName,
      colour: tool.colour,
      open: tool === openTool,
    })),
  ]
  return (
    <nav
      aria-label="Main"
      className="shell-frame fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {tabs.map((tab) => (
        <a
          key={tab.href}
          href={tab.href}
          aria-current={tab.open ? 'page' : undefined}
          className="group flex min-h-17 flex-1 flex-col items-center justify-center gap-1.5 text-sm aria-[current]:font-bold"
        >
          <span
            className="h-3 w-7 rounded-b-md border-t-4 border-black/25 transition-[height] group-aria-[current]:h-5"
            style={{ background: tab.colour }}
          />
          {tab.label}
        </a>
      ))}
    </nav>
  )
}

function UpdateBar() {
  if (!useUpdateReady()) return null
  return (
    <div role="status" className="shell-frame border-b border-line bg-paper">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 md:px-8">
        A new version of Teacher’s Pet is ready. Your saved work stays as it is.
        <button className="button button-small" onClick={switchToNewVersion}>
          Update now
        </button>
      </div>
    </div>
  )
}
