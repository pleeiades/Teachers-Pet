import { useId, useState } from 'react'
import { Dialog } from '../../app/Dialog.tsx'
import { attempt } from '../../app/toast.ts'
import { AssetImage } from '../../storage/AssetImage.tsx'
import { changeItem } from '../../storage/items.ts'
import { ChoosePictures } from './ChoosePictures.tsx'
import { Glyph } from './Glyph.tsx'
import { COLOURS, FONTS, FIRST_LOOK } from './look.ts'
import { KEYPADS, MAX_WORD, MAX_WORDS, type Look } from './model.ts'
import { readWords } from './words.ts'

export const KEYPAD_NAMES: Record<Look['keypads'][number], { name: string; holds: string }> = {
  maths: { name: 'Maths', holds: '0 to 9, + − × ÷ and =' },
  letters: { name: 'Letters', holds: 'a to z, capitals and punctuation' },
  words: { name: 'Words', holds: 'Whole words that you type in' },
  pictures: { name: 'Pictures', holds: 'ALD symbols, or your own pictures' },
  ticks: { name: 'Ticks', holds: 'Ticks, crosses, circles, dots and lines' },
}

interface Props {
  id: string
  look: Look
  /** Shown straight after the file is chosen, before a student begins. */
  starting: boolean
  onClose: () => void
}

/** Chooses the keypads, font and colour. Each choice saves and shows on the page behind it at once. */
export function SetUp({ id, look, starting, onClose }: Props) {
  const [typed, setTyped] = useState(look.words.join('\n'))
  const [left, setLeft] = useState<string[]>([])
  const [choosing, setChoosing] = useState(false)
  const wordsId = useId()

  const pictures = look.pictures ?? []

  const change = (update: (look: Look) => Partial<Look>) =>
    void attempt(
      () =>
        changeItem(id, 'worksheet', (data) => {
          const current = data.look ?? FIRST_LOOK
          return { ...data, look: { ...current, ...update(current) } }
        }),
      'That choice couldn’t be saved.',
    )

  return (
    <Dialog label="Set up the worksheet" className="dialog-tall" onClose={onClose}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold">Set up the worksheet</h2>
        <button className="button button-main button-small" onClick={onClose}>
          {starting ? 'Start' : 'Done'}
        </button>
      </div>

      <fieldset className="mt-4">
        <legend className="mb-1.5 font-semibold">Keypads</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {KEYPADS.map((keypad) => {
            const checked = look.keypads.includes(keypad)
            return (
              <label key={keypad} className="keypad-choice">
                <input
                  type="checkbox"
                  className="size-6 shrink-0 accent-ink"
                  checked={checked}
                  // There has to be something to place.
                  disabled={checked && look.keypads.length === 1}
                  onChange={() =>
                    change(({ keypads }) => {
                      const chosen = KEYPADS.filter((each) => (each === keypad ? !checked : keypads.includes(each)))
                      return chosen.length > 0 ? { keypads: chosen } : {}
                    })
                  }
                />
                <span>
                  <span className="block font-semibold">{KEYPAD_NAMES[keypad].name}</span>
                  <span className="block text-sm text-quiet">{KEYPAD_NAMES[keypad].holds}</span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      {look.keypads.includes('words') && (
        <div className="mt-4">
          <label htmlFor={wordsId} className="font-semibold">
            Words, with a comma or a new line between them
          </label>
          <textarea
            id={wordsId}
            className="field mt-1.5"
            rows={3}
            value={typed}
            autoCapitalize="none"
            placeholder="solid, liquid, gas"
            onChange={(event) => {
              const read = readWords(event.target.value)
              setTyped(event.target.value)
              setLeft(read.left)
              change(() => ({ words: read.words }))
            }}
          />
          <p role="status" className="text-sm font-semibold text-alert">
            {left.length > 0 &&
              `Not added: ${left.slice(0, 3).join(', ')}${left.length > 3 ? ' and others' : ''}. There’s room for ${MAX_WORDS} words of up to ${MAX_WORD} letters.`}
          </p>
        </div>
      )}

      {look.keypads.includes('pictures') && (
        <div className="mt-4">
          <h3 className="font-semibold">Pictures</h3>
          {pictures.length > 0 && (
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {pictures.map(({ name, picture }) => (
                <li key={picture.image} className="size-12 rounded border border-line p-0.5">
                  <AssetImage id={picture.image} alt={name} className="h-full w-full object-contain" />
                </li>
              ))}
            </ul>
          )}
          <button className="button button-small mt-2" onClick={() => setChoosing(true)}>
            {pictures.length > 0 ? 'Change the pictures' : 'Choose pictures'}
          </button>
        </div>
      )}
      {choosing && (
        <ChoosePictures
          pictures={pictures}
          onChange={(update) => change((current) => ({ pictures: update(current.pictures ?? []) }))}
          onClose={() => setChoosing(false)}
        />
      )}

      <Options
        label="Font"
        className="sm:grid-cols-4"
        options={FONTS}
        value={look.font}
        onChange={(font) => change(() => ({ font }))}
        sample={(font) => (
          <span className="look-sample" style={{ color: COLOURS[look.colour].value }}>
            <Glyph symbol="Aa 27" font={font} />
          </span>
        )}
      />
      <Options
        label="Colour"
        className="grid-cols-3 sm:grid-cols-5"
        options={COLOURS}
        value={look.colour}
        onChange={(colour) => change(() => ({ colour }))}
        sample={(colour) => <span className="look-colour" style={{ background: COLOURS[colour].value }} />}
      />
      <p className="mt-4 text-sm text-quiet">
        {starting
          ? 'You can change these later from the More menu.'
          : 'A new font or colour also changes what’s already on the page.'}
      </p>
    </Dialog>
  )
}

/** Like Choice, with a picture of each option. */
function Options<T extends string>(props: {
  label: string
  className: string
  options: Record<T, { name: string }>
  value: T
  onChange: (value: T) => void
  sample: (option: T) => React.ReactNode
}) {
  const { label, className, options, value, onChange, sample } = props
  const name = useId()
  return (
    <fieldset className="mt-4">
      <legend className="mb-1.5 font-semibold">{label}</legend>
      <div className={`grid gap-2 ${className.includes('grid-cols-3') ? '' : 'grid-cols-2'} ${className}`}>
        {(Object.keys(options) as T[]).map((option) => (
          <label key={option} className="look-choice">
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option === value}
              onChange={() => onChange(option)}
            />
            {sample(option)}
            {options[option].name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
