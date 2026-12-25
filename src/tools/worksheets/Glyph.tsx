import { AssetImage } from '../../storage/AssetImage.tsx'
import { FONTS, heightOf, SHAPES, SHAPE_STROKE } from './look.ts'
import type { Look, Mark, Stamp } from './model.ts'

/**
 * A symbol, letter or word where a digit is `--size` high. The hidden text makes
 * room for it, and the drawing puts its middle in the same place in every browser.
 */
export function Glyph({ symbol, picture, font, src }: Stamp & {
  font: Look['font']
  /** The picture's address if it's already loaded, for printing. */
  src?: string
}) {
  if (picture) {
    return (
      <span className="glyph glyph-picture" aria-hidden="true">
        {src ? <img src={src} alt="" /> : <AssetImage id={picture.image} alt="" />}
      </span>
    )
  }
  const shape = SHAPES[symbol]
  if (shape) {
    return (
      <span className="glyph" aria-hidden="true">
        <svg viewBox="-500 -500 1000 1000" className="glyph-shape">
          {shape.filled ? (
            <path d={shape.path} fill="currentColor" />
          ) : (
            <path
              d={shape.path}
              fill="none"
              stroke="currentColor"
              strokeWidth={SHAPE_STROKE}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
      </span>
    )
  }
  const { family, weight, digit } = FONTS[font]
  return (
    <span
      className="glyph"
      aria-hidden="true"
      style={{ fontFamily: `"${family}", sans-serif`, fontWeight: weight, '--digit': String(digit) }}
    >
      <span className="glyph-room">{symbol}</span>
      {/* Square, because browsers skip painting a drawing less than a pixel wide, even when its text spills out. */}
      <svg viewBox="-500 -500 1000 1000" className="glyph-text">
        <text y="500" textAnchor="middle" fontSize={1000 / digit} fill="currentColor">
          {symbol}
        </text>
      </svg>
    </span>
  )
}

/** Places something on a page. The page is a size container, so `cqw` is a share of its width. */
export const markStyle = (mark: Mark) => ({
  left: `${mark.x * 100}%`,
  top: `${mark.y * 100}%`,
  '--size': `${heightOf(mark) * 100}cqw`,
})
