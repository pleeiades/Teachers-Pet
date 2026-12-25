import { useState } from 'react'
import { Dialog } from '../../app/Dialog.tsx'
import { PicturePicker } from '../../library/PicturePicker.tsx'
import { AssetImage } from '../../storage/AssetImage.tsx'
import { changeItem } from '../../storage/items.ts'
import type { Item } from '../../storage/types.ts'
import { MAX_SENTENCE, MAX_WORD, type TopicWord } from './model.ts'
import { editWord, withGap } from './words.ts'

interface Props {
  item: Item<'topic'>
  id: string
  onGo: (id: string) => void
  onRemove: (word: TopicWord, at: number) => Promise<void>
  onClose: () => void
}

export function WordDialog(props: Props) {
  const { item, id, onGo, onClose } = props
  const { words } = item.data
  const at = words.findIndex((entry) => entry.id === id)
  const label = `Word ${at + 1} of ${words.length}`
  const [before, after] = [words[at - 1], words[at + 1]]
  return (
    <Dialog label={label} className="dialog-tall" onClose={onClose}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-lg font-bold">{label}</h2>
        <button className="button button-small" disabled={!before} onClick={() => before && onGo(before.id)}>
          Back
        </button>
        <button className="button button-small" disabled={!after} onClick={() => after && onGo(after.id)}>
          Next
        </button>
        <button className="button button-main button-small" onClick={onClose}>
          Done
        </button>
      </div>
      {/* A fresh form for each word, so one word's typing never lands in another. */}
      <WordForm key={id} {...props} at={at} />
    </Dialog>
  )
}

function WordForm({ item, id, at, onRemove }: Props & { at: number }) {
  const entry = item.data.words[at]!
  const [word, setWord] = useState(entry.word)
  const [sentence, setSentence] = useState(entry.sentence)
  const [failed, setFailed] = useState(false)

  const save = async (change: Partial<TopicWord>) => {
    try {
      await changeItem(item.id, 'topic', (data) => editWord(data, id, change))
      setFailed(false)
    } catch (error) {
      console.error(error)
      setFailed(true)
    }
  }

  return (
    <div className="mt-4">
      {failed && (
        <p role="alert" className="mb-3 font-semibold text-alert">
          That change couldn’t be saved. This device may be out of storage space.
        </p>
      )}
      <div className="flex items-start gap-4">
        <div className="flex aspect-square w-24 shrink-0 items-center justify-center border-2 border-ink p-1.5 md:w-36">
          {entry.image ? (
            <AssetImage id={entry.image} alt="" className="h-full w-full object-contain" />
          ) : (
            <span className="text-center text-sm text-quiet">No picture</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <label className="block">
            <span className="font-semibold">Word</span>
            <input
              className="field mt-1 text-lg"
              value={word}
              maxLength={MAX_WORD}
              autoComplete="off"
              autoCapitalize="none"
              onChange={(event) => {
                setWord(event.target.value)
                void save({ word: event.target.value })
              }}
            />
          </label>
          <button className="button button-small mt-2" onClick={() => void onRemove(entry, at)}>
            Remove this word
          </button>
        </div>
      </div>
      <label className="mt-4 block">
        <span className="font-semibold">Sentence for the worksheets</span> <span className="text-quiet">(optional)</span>
        <textarea
          className="field mt-1"
          rows={2}
          value={sentence}
          maxLength={MAX_SENTENCE}
          aria-describedby="sentence-help"
          onChange={(event) => {
            // A sentence prints as one paragraph.
            const next = event.target.value.replace(/\n/g, ' ')
            setSentence(next)
            void save({ sentence: next })
          }}
        />
      </label>
      <p id="sentence-help" className="mt-1 text-sm text-quiet">
        {!sentence.trim()
          ? 'The word becomes a gap for students to fill. Without a sentence, they write their own.'
          : withGap({ word, sentence })
            ? `“${word.trim()}” will be a gap for students to fill.`
            : `This sentence needs to use “${word.trim()}”, spelt the same way, to make a gap. For now, students will write their own.`}
      </p>
      <div className="mt-4 border-t border-line pt-4">
        <PicturePicker
          word={word}
          chosen={entry.arasaacId}
          onPick={({ image, arasaacId }) => void save({ image, arasaacId })}
        />
        {entry.image && (
          <button className="button button-small mt-2" onClick={() => void save({ image: null, arasaacId: null })}>
            Remove the picture
          </button>
        )}
      </div>
    </div>
  )
}
