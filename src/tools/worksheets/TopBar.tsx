import { useEffect, useRef, useState } from 'react'
import { PageTitle } from '../../app/Page.tsx'
import { backIcon, moreIcon, printIcon, redoIcon, undoIcon } from './icons.tsx'

export interface MenuAction {
  label: string
  run: () => void
  disabled?: boolean
}

interface Props {
  title: string
  undo?: () => void
  redo?: () => void
  onPrint: () => void
  menu: MenuAction[]
}

export function TopBar({ title, undo, redo, onPrint, menu }: Props) {
  return (
    <div className="flex items-center gap-1 border-b border-line bg-paper px-1 pt-[env(safe-area-inset-top)] md:gap-2 md:px-3">
      <a href="#/worksheets" className="bar-button" aria-label="Back to Fill-in worksheets">
        {backIcon}
        <span className="hidden md:inline">Back</span>
      </a>
      <PageTitle tab="Worksheet | Teacher’s Pet" className="min-w-0 flex-1 truncate text-lg! md:text-xl!">
        {title}
      </PageTitle>
      <button className="bar-button" aria-label="Undo" disabled={!undo} onClick={undo}>
        {undoIcon}
        <span className="hidden lg:inline">Undo</span>
      </button>
      <button className="bar-button" aria-label="Redo" disabled={!redo} onClick={redo}>
        {redoIcon}
        <span className="hidden lg:inline">Redo</span>
      </button>
      <button className="bar-button" aria-label="Print" onClick={onPrint}>
        {printIcon}
        <span className="hidden sm:inline">Print</span>
      </button>
      <Menu actions={menu} />
    </div>
  )
}

function Menu({ actions }: { actions: MenuAction[] }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    addEventListener('pointerdown', outside)
    addEventListener('keydown', escape)
    return () => {
      removeEventListener('pointerdown', outside)
      removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div ref={box} className="relative">
      <button ref={button} className="bar-button" aria-label="More" aria-expanded={open} onClick={() => setOpen(!open)}>
        {moreIcon}
        <span className="hidden sm:inline">More</span>
      </button>
      {open && (
        <ul className="absolute top-full right-0 z-10 w-64 rounded-lg border border-line bg-paper py-2 shadow-lg">
          {actions.map(({ label, run, disabled }) => (
            <li key={label}>
              <button
                className="flex min-h-12 w-full items-center px-4 text-left hover:bg-room disabled:text-quiet disabled:opacity-60"
                disabled={disabled}
                onClick={() => {
                  setOpen(false)
                  run()
                }}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
