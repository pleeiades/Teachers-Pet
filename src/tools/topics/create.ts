import { createItem } from '../../storage/items.ts'
import { newTopic } from './words.ts'

export const NEW_TITLE = 'New topic'

export async function createTopic(): Promise<string> {
  const { id } = await createItem({ kind: 'topic', title: NEW_TITLE, data: newTopic() })
  return id
}
