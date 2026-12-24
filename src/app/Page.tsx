import { useEffect, useRef, type ReactNode } from 'react'

/** Sets the tab's title and moves focus to the heading, so a page change is announced. */
export function PageTitle({ children, tab, className = '' }: { children: ReactNode; tab: string; className?: string }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    document.title = tab
    scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [tab])
  return (
    <h1 ref={heading} tabIndex={-1} className={`text-3xl leading-tight font-bold md:text-4xl ${className}`}>
      {children}
    </h1>
  )
}
