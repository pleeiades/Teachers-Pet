import type { ReactNode } from 'react'

const icon = (drawing: ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    className="size-6 shrink-0"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {drawing}
  </svg>
)

export const backIcon = icon(<path d="M15 5l-7 7 7 7" />)
export const nextIcon = icon(<path d="M9 5l7 7-7 7" />)
export const undoIcon = icon(<path d="M8 5L4 9l4 4M4 9h10a5.5 5.5 0 010 11h-3" />)
export const redoIcon = icon(<path d="M16 5l4 4-4 4M20 9H10a5.5 5.5 0 000 11h3" />)
export const printIcon = icon(<path d="M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z" />)
export const moreIcon = icon(<path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.5" />)
export const binIcon = icon(<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />)
export const plusIcon = icon(<path d="M12 5v14M5 12h14" />)
export const minusIcon = icon(<path d="M5 12h14" />)
export const gripIcon = icon(<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" strokeWidth="3" />)
