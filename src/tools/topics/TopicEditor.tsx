import { useState } from 'react'
import { PageTitle } from '../../app/Page.tsx'
import { toolHref } from '../../app/router.ts'
import { attempt, showToast } from '../../app/toast.ts'
import { useDraft } from '../../app/useDraft.ts'
import { AssetImage } from '../../storage/AssetImage.tsx'
import { MAX_TITLE, changeItem, renameItem } from '../../storage/items.ts'
import type { Item } from '../../storage/types.ts'
import { toolFor } from '../registry.ts'
import { AddWords } from './AddWords.tsx'
import { NEW_TITLE } from './create.ts'
import { MakeSection } from './MakeSection.tsx'
import type { TopicData, TopicWord } from './model.ts'
import { WordDialog } from './WordDialog.tsx'
import { putWordBack, removeWord } from './words.ts'

export function TopicEditor({ item }: { item: Item<'topic'> }) {
  const { words } = item.data
  const [open, setOpen] = useState<string | null>(null)
  const change = (edit: (data: TopicData) => TopicData) => changeItem(item.id, 'topic', edit)
  const title = useDraft(item.title, (value) => renameItem(item.id, value), 'The new name wasn’t saved.')

  const remove = async (word: TopicWord, at: number) => {
    setOpen(null)
    await attempt(() => change((data) => removeWord(data, word.id)), 'That word couldn’t be removed.')
    showToast(`Removed “${word.word}”`, {
      label: 'Undo',
      run: () => void attempt(() => change((data) => putWordBack(data, word, at)), 'That word couldn’t be put back.'),
    })
  }

  return (
    <>
      <PageTitle tab="Topic | Teacher’s Pet" className="sr-only">
        Topic builder
      </PageTitle>
      <a href={toolHref(toolFor('topic'))} className="link inline-flex min-h-11 items-center">
        All topics
      </a>
      <label className="mt-2 block max-w-2xl">
        <span className="font-semibold">Topic name</span>
        <input
          {...title}
          onFocus={(event) => {
            title.onFocus()
            if (event.target.value === NEW_TITLE) event.target.select()
          }}
          className="field mt-1 text-xl font-bold"
          maxLength={MAX_TITLE}
          autoComplete="off"
        />
      </label>

      <section aria-labelledby="words" className="mt-8">
        <h2 id="words" className="text-2xl font-bold">
          Words
        </h2>
        <AddWords item={item} />
        {words.length > 0 && (
          <>
            <p className="mt-6 max-w-prose">
              Check each picture. Press a word to change its picture, or to add a sentence for the worksheets.
            </p>
            <ol
              aria-label="Words in this topic"
              className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))] gap-3"
            >
              {words.map((entry) => (
                <li key={entry.id}>
                  <WordCard entry={entry} onOpen={() => setOpen(entry.id)} />
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      {words.length > 0 && <MakeSection item={item} />}

      {open && words.some((entry) => entry.id === open) && (
        <WordDialog item={item} id={open} onGo={setOpen} onRemove={remove} onClose={() => setOpen(null)} />
      )}
    </>
  )
}

function WordCard({ entry, onOpen }: { entry: TopicWord; onOpen: () => void }) {
  return (
    <button
      className="flex h-full w-full flex-col items-center gap-2 rounded-lg border-2 border-line bg-paper p-2.5 hover:border-ink"
      onClick={onOpen}
    >
      <span className="flex h-24 w-full items-center justify-center">
        {entry.image ? (
          <AssetImage id={entry.image} alt="" className="h-full w-full object-contain" />
        ) : (
          <span className="text-sm text-quiet">Choose a picture</span>
        )}
      </span>
      <span className="font-student text-lg leading-tight font-bold wrap-anywhere">{entry.word.trim() || 'No word'}</span>
      {entry.sentence.trim() && <span className="text-sm text-quiet">Has a sentence</span>}
    </button>
  )
}
