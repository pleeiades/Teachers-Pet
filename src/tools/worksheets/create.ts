import { createItem, listItems } from '../../storage/items.ts'
import { FIRST_LOOK } from './look.ts'
import { DEFAULT_SIZE } from './sizes.ts'

/** Starts a worksheet with no pages, which opens on the screen for choosing a file. */
export async function createWorksheet(): Promise<string> {
  // Reuses one that was started and left, so empty worksheets don't pile up.
  const saved = await listItems('worksheet')
  const empty = saved.find((item) => item.data.pages.length === 0)
  if (empty) return empty.id
  // Starts from the last set-up, except its words and pictures, which belong to that worksheet.
  const last = saved[0]?.data.look ?? FIRST_LOOK
  const keypads = last.keypads.filter((keypad) => keypad !== 'words' && keypad !== 'pictures')
  const item = await createItem({
    kind: 'worksheet',
    title: 'New worksheet',
    data: {
      pages: [],
      symbolSize: DEFAULT_SIZE,
      marks: [],
      look: { ...last, keypads: keypads.length > 0 ? keypads : FIRST_LOOK.keypads, words: [], pictures: [] },
    },
  })
  return item.id
}
