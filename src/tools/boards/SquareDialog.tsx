import { useMemo, useState } from 'react'
import { Dialog } from '../../app/Dialog.tsx'
import { PicturePicker } from '../../library/PicturePicker.tsx'
import { useRecordings } from '../../speech/useRecordings.ts'
import { speak, useVoice } from '../../speech/voice.ts'
import { changeItem } from '../../storage/items.ts'
import type { Item } from '../../storage/types.ts'
import { changeSquare, isBlank, type Square } from './grid.ts'
import { SayItAs } from './SayItAs.tsx'
import { SquareFace } from './SquareFace.tsx'

interface Props {
  item: Item<'board'>
  at: number
  onGo: (at: number) => void
  onMove: () => void
  onClose: () => void
}

export function SquareDialog(props: Props) {
  const { item, at, onGo, onClose } = props
  const last = item.data.cells.length - 1
  return (
    <Dialog label={`Square ${at + 1} of ${last + 1}`} className="dialog-tall" onClose={onClose}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-lg font-bold">
          Square {at + 1} of {last + 1}
        </h2>
        <button className="button button-small" disabled={at === 0} onClick={() => onGo(at - 1)}>
          Back
        </button>
        <button className="button button-small" disabled={at === last} onClick={() => onGo(at + 1)}>
          Next
        </button>
        <button className="button button-main button-small" onClick={onClose}>
          Done
        </button>
      </div>
      {/* A fresh form for each square, so one square's typing never lands in another. */}
      <SquareForm key={at} {...props} />
    </Dialog>
  )
}

function SquareForm({ item, at, onGo, onMove, onClose }: Props) {
  const square = item.data.cells[at]!
  const voice = useVoice()
  const [word, setWord] = useState(square.word)
  const recordings = useRecordings(useMemo(() => [square.sound], [square.sound]))
  // Not while a new word is still being saved.
  const recording = square.sound && word === square.word ? recordings.get(square.sound) : undefined
  const [failed, setFailed] = useState(false)
  // Clearing the square starts the picture search again too.
  const [formKey, setFormKey] = useState(0)

  const save = async (change: Partial<Square>) => {
    try {
      await changeItem(item.id, 'board', (board) => changeSquare(board, at, change))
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
        <div className="aspect-square w-28 shrink-0 border-2 border-ink p-1.5 md:w-40">
          <SquareFace square={{ ...square, word }} />
        </div>
        <div className="min-w-0 flex-1">
          <label className="block">
            <span className="font-semibold">Word</span>
            <input
              autoFocus
              data-focus
              className="field mt-1 text-lg"
              value={word}
              maxLength={80}
              autoComplete="off"
              autoCapitalize="none"
              enterKeyHint="next"
              onChange={(event) => {
                setWord(event.target.value)
                // A recorded voice belongs to the old word.
                void save({ word: event.target.value, sound: null })
              }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
                if (at === item.data.cells.length - 1) onClose()
                else onGo(at + 1)
              }}
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              className="button button-small"
              disabled={!word.trim() || (!voice && !recording)}
              onClick={() => speak(word, undefined, recording)}
            >
              Hear it
            </button>
            <button className="button button-small" disabled={isBlank(square)} onClick={onMove}>
              Move
            </button>
            <button
              className="button button-small"
              disabled={isBlank(square)}
              onClick={() => {
                setWord('')
                setFormKey((key) => key + 1)
                void save({ word: '', image: null, sound: null, arasaacId: null })
              }}
            >
              Clear
            </button>
          </div>
          <SayItAs word={word} sound={square.sound} onPick={(sound) => void save({ sound })} />
        </div>
      </div>
      <div className="mt-4 border-t border-line pt-4">
        <PicturePicker
          key={formKey}
          word={word}
          chosen={square.arasaacId}
          // A library picture can change how a word like "tear" is said. The teacher's own picture can't.
          onPick={({ image, arasaacId }) => void save({ image, arasaacId, ...(arasaacId === null ? {} : { sound: null }) })}
        />
        {square.image && (
          <button
            className="button button-small mt-2"
            onClick={() => void save({ image: null, arasaacId: null })}
          >
            Remove the picture
          </button>
        )}
      </div>
    </div>
  )
}
