import { createItem } from '../../storage/items.ts'
import { newStory } from './pages.ts'

export const NEW_TITLE = 'New story'

export async function createStory(): Promise<string> {
  const { id } = await createItem({ kind: 'story', title: NEW_TITLE, data: newStory() })
  return id
}
