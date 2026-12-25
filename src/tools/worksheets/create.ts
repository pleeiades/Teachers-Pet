import { createItem, listItems } from '../../storage/items.ts'
import { DEFAULT_SIZE } from './sizes.ts'

/** Starts a worksheet with no pages, which opens on the screen for choosing a file. */
export async function createWorksheet(): Promise<string> {
  // Reuses one that was started and left, so empty worksheets don't pile up.
  const empty = (await listItems('worksheet')).find((item) => item.data.pages.length === 0)
  if (empty) return empty.id
  const item = await createItem({
    kind: 'worksheet',
    title: 'New worksheet',
    data: { pages: [], symbolSize: DEFAULT_SIZE, marks: [] },
  })
  return item.id
}
