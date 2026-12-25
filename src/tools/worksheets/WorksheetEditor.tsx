import type { Item } from '../../storage/types.ts'
import { FillIn } from './FillIn.tsx'
import { StartScreen } from './StartScreen.tsx'
import './worksheets.css'

export function WorksheetEditor({ item }: { item: Item<'worksheet'> }) {
  return item.data.pages.length === 0 ? <StartScreen item={item} /> : <FillIn item={item} />
}
