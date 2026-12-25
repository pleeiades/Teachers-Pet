import { savePicture } from '../../library/download.ts'
import { loadLibrary, suggestPicture } from '../../library/search.ts'
import { changeItem } from '../../storage/items.ts'
import type { TopicWord } from './model.ts'
import { sameWord } from './words.ts'

/**
 * Gives new words a picture where the library has one by that name. A word is
 * left alone if the teacher has changed it or chosen a picture in the meantime.
 */
export async function findPictures(topicId: string, words: TopicWord[]): Promise<void> {
  const library = await loadLibrary()
  for (const { id, word } of words) {
    const picture = suggestPicture(library, word)
    if (!picture) continue
    const image = await savePicture(picture.id)
    await changeItem(topicId, 'topic', (data) => ({
      ...data,
      words: data.words.map((entry) =>
        entry.id === id && !entry.image && sameWord(entry.word) === sameWord(word)
          ? { ...entry, image, arasaacId: picture.id }
          : entry,
      ),
    }))
  }
}
