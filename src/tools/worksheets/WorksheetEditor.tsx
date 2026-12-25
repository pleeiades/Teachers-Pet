import '@fontsource/andika/latin-400.css'
import '@fontsource/arimo/latin-400.css'
import '@fontsource/comic-neue/latin-400.css'
import { useState } from 'react'
import type { Item } from '../../storage/types.ts'
import { FillIn } from './FillIn.tsx'
import { StartScreen } from './StartScreen.tsx'
import './worksheets.css'

export function WorksheetEditor({ item }: { item: Item<'worksheet'> }) {
  // Set as soon as the pages are saved, so the set-up opens before a student can begin.
  const [starting, setStarting] = useState(false)
  if (item.data.pages.length === 0) return <StartScreen item={item} onOpened={() => setStarting(true)} />
  return <FillIn item={item} starting={starting} />
}
