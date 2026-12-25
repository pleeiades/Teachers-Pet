import { AssetImage } from '../../storage/AssetImage.tsx'
import type { Square } from './grid.ts'

/** The picture above its word, sized to whatever square it's in. */
export function SquareFace({ square }: { square: Square }) {
  const longest = Math.max(1, ...square.word.split(/\s+/).map((part) => part.length))
  return (
    <span className="square-face" style={{ '--longest': String(longest) }}>
      {square.image && <AssetImage id={square.image} alt="" className="min-h-0 w-full flex-1 object-contain" />}
      {square.word && <span className={`square-word ${square.image ? '' : 'square-word-alone'}`}>{square.word}</span>}
    </span>
  )
}
