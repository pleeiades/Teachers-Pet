import { useState, type SubmitEvent } from 'react'
import { count } from '../../app/dates.ts'
import { attempt } from '../../app/toast.ts'
import { changeItem } from '../../storage/items.ts'
import type { Item } from '../../storage/types.ts'
import { findPictures } from './findPictures.ts'
import { MAX_WORD, MAX_WORDS } from './model.ts'
import { addWords, readList } from './words.ts'

export function AddWords({ item }: { item: Item<'topic'> }) {
  const [typed, setTyped] = useState('')
  const [looking, setLooking] = useState(0)
  const [note, setNote] = useState('')
  const full = item.data.words.length >= MAX_WORDS

  const add = async () => {
    const list = readList(typed)
    if (list.length === 0) return
    let result: ReturnType<typeof addWords> | undefined
    const saved = await attempt(async () => {
      await changeItem(item.id, 'topic', (data) => {
        result = addWords(data, list)
        return result.data
      })
      return true
    }, 'Your words couldn’t be saved.')
    if (!saved || !result) return

    const { added, left } = result
    setTyped(left.join('\n'))
    setNote(
      left.length > 0
        ? `${count(left.length, 'word')} couldn’t be added. A topic holds ${MAX_WORDS} words of up to ${MAX_WORD} letters each.`
        : added.length === 0
          ? 'Those words are already here.'
          : '',
    )
    if (added.length === 0) return
    setLooking((n) => n + 1)
    try {
      await findPictures(item.id, added)
    } catch (error) {
      console.warn(error)
      setNote('Some pictures couldn’t be added. Check the internet, then press a word to choose its picture.')
    } finally {
      setLooking((n) => n - 1)
    }
  }

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    void add()
  }

  return (
    <form onSubmit={submit} className="mt-2 max-w-2xl">
      <label htmlFor="new-words" className="block">
        Type or paste this week’s words, with a comma or a new line between them.
      </label>
      <div className="mt-2 flex flex-wrap items-start gap-3">
        <textarea
          id="new-words"
          className="field min-w-0 flex-1 basis-64 text-lg"
          rows={3}
          value={typed}
          disabled={full && !typed}
          placeholder="rain, cloud, wind, storm"
          autoCapitalize="none"
          onChange={(event) => setTyped(event.target.value)}
        />
        <button className="button button-main w-full sm:w-auto" disabled={!typed.trim()}>
          Add words
        </button>
      </div>
      <p role="status" className="mt-2 min-h-6 text-quiet">
        {looking > 0 ? 'Finding pictures…' : note || (full ? `This topic has ${MAX_WORDS} words, which is the most it can hold.` : '')}
      </p>
    </form>
  )
}
