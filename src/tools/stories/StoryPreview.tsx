import { AssetImage } from '../../storage/AssetImage.tsx'
import type { Item } from '../../storage/types.ts'

/** A photo may show a child, so it's left off the home page, where the class might see it. */
export function StoryPreview({ item, onHomePage = false }: { item: Item<'story'>; onHomePage?: boolean }) {
  const image = item.data.pages.find((page) => page.image)?.image
  return (
    <div className="flex h-full flex-col gap-1 p-1.5">
      <div className="min-h-0 flex-1">
        {image && onHomePage && <div className="h-full rounded-sm bg-line" />}
        {image && !onHomePage && <AssetImage id={image} alt="" className="h-full w-full object-contain" />}
      </div>
      <span className="h-1 w-full rounded-full bg-quiet/50" />
      <span className="h-1 w-2/3 rounded-full bg-quiet/50" />
    </div>
  )
}
