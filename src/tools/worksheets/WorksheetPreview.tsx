import { AssetImage } from '../../storage/AssetImage.tsx'
import type { Item } from '../../storage/types.ts'

export function WorksheetPreview({ item }: { item: Item<'worksheet'> }) {
  const page = item.data.pages[0]
  return page ? <AssetImage id={page.image} alt="" className="h-full w-full object-cover object-top" /> : null
}
