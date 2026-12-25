import { GLYPHS } from './glyphs.ts'
import type { Mark, MathsSymbol } from './model.ts'

/** A symbol drawn so that a digit fills the height it is given. */
export function Glyph({ symbol, className = '' }: { symbol: MathsSymbol; className?: string }) {
  return (
    <svg viewBox="-400 -500 800 1000" className={`glyph ${className}`} aria-hidden="true">
      <path d={GLYPHS[symbol]} />
    </svg>
  )
}

/** Places something on a page. The page is a size container, so `cqw` is a share of its width. */
export const markStyle = ({ x, y, size }: Pick<Mark, 'x' | 'y' | 'size'>) => ({
  left: `${x * 100}%`,
  top: `${y * 100}%`,
  '--size': `${size * 100}cqw`,
})
