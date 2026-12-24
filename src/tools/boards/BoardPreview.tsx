import { AssetImage } from '../../storage/AssetImage.tsx'
import type { Item } from '../../storage/types.ts'

export function BoardPreview({ item }: { item: Item<'board'> }) {
  const { rows, cols, cells } = item.data
  return (
    <div
      className="grid h-full w-full gap-px bg-line p-px"
      style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}
    >
      {cells.map((cell, i) => (
        <div key={i} className="flex min-w-0 items-center justify-center overflow-hidden bg-paper">
          {cell.image ? (
            <AssetImage id={cell.image} alt="" className="h-full w-full object-contain" />
          ) : (
            cell.word && <span className="h-1 w-3/5 rounded-full bg-quiet/50" />
          )}
        </div>
      ))}
    </div>
  )
}
