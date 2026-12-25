import { AssetImage } from '../../storage/AssetImage.tsx'
import type { Item } from '../../storage/types.ts'

export function TopicPreview({ item }: { item: Item<'topic'> }) {
  return (
    <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-px bg-line p-px">
      {[0, 1, 2, 3].map((i) => {
        const entry = item.data.words[i]
        return (
          <div key={i} className="flex min-h-0 min-w-0 items-center justify-center overflow-hidden bg-paper">
            {entry?.image ? (
              <AssetImage id={entry.image} alt="" className="h-full w-full object-contain" />
            ) : (
              entry && <span className="h-1 w-3/5 rounded-full bg-quiet/50" />
            )}
          </div>
        )
      })}
    </div>
  )
}
