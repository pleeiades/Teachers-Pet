import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Dialog } from '../../app/Dialog.tsx'
import { PicturePicker } from '../../library/PicturePicker.tsx'
import { AssetImage } from '../../storage/AssetImage.tsx'
import { listItems } from '../../storage/items.ts'
import { MAX_PICTURES, type NamedPicture } from './model.ts'
import { addPictures } from './pictures.ts'

interface Props {
  pictures: NamedPicture[]
  onChange: (update: (pictures: NamedPicture[]) => NamedPicture[]) => void
  onClose: () => void
}

/** Chooses the pictures a student can place, from the library, a saved board or the teacher's own. */
export function ChoosePictures({ pictures, onChange, onClose }: Props) {
  const full = pictures.length >= MAX_PICTURES
  const remove = (image: string) => onChange((list) => list.filter((each) => each.picture.image !== image))

  return (
    <Dialog label="Choose pictures" className="dialog-tall" onClose={onClose}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold">Choose pictures</h2>
        <button className="button button-main button-small" onClick={onClose}>
          Done
        </button>
      </div>

      <p role="status" className="mt-3 text-sm text-quiet">
        {full
          ? `That’s the most a worksheet can have, which is ${MAX_PICTURES}. Take one off to add another.`
          : pictures.length > 0
            ? 'These are on the keypad. Press one to take it off.'
            : 'Pictures you choose will go on the keypad.'}
      </p>
      {pictures.length > 0 && (
        <ul aria-label="On the keypad" className="mt-1.5 flex flex-wrap gap-1.5">
          {pictures.map(({ name, picture }) => (
            <li key={picture.image}>
              <button
                className="size-14 rounded-md border-2 border-line bg-paper p-1 hover:border-alert"
                aria-label={`Take off ${name}`}
                title={name}
                onClick={() => remove(picture.image)}
              >
                <AssetImage id={picture.image} alt="" className="h-full w-full object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <FromBoard disabled={full} onAdd={(added) => onChange((list) => addPictures(list, added))} />

      <div className="mt-4 border-t border-line pt-4">
        <PicturePicker
          chosen={pictures.map(({ picture }) => picture.arasaacId)}
          onPick={({ image, arasaacId, name }) =>
            onChange((list) =>
              // Pressing a library picture again takes it off.
              arasaacId !== null && list.some((each) => each.picture.image === image)
                ? list.filter((each) => each.picture.image !== image)
                : addPictures(list, [{ name, picture: { image, arasaacId } }]),
            )
          }
        />
      </div>
    </Dialog>
  )
}

/** Brings in every picture from an ALD board the teacher has already made. */
function FromBoard({ disabled, onAdd }: { disabled: boolean; onAdd: (pictures: NamedPicture[]) => void }) {
  const boards = useLiveQuery(async () => (await listItems('board')).filter(({ data }) => data.cells.some((cell) => cell.image)))
  const [wanted, setWanted] = useState('')
  if (!boards || boards.length === 0) return null
  const board = boards.find(({ id }) => id === wanted) ?? boards[0]!

  return (
    <div className="mt-4 border-t border-line pt-4">
      <label className="block">
        <span className="font-semibold">Use the pictures from an ALD board</span>
        <select className="field mt-1" value={board.id} onChange={(event) => setWanted(event.target.value)}>
          {boards.map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      </label>
      <button
        className="button button-small mt-2"
        disabled={disabled}
        onClick={() =>
          onAdd(
            board.data.cells.flatMap(({ word, image, arasaacId }) =>
              image ? [{ name: word, picture: { image, arasaacId } }] : [],
            ),
          )
        }
      >
        Add this board’s pictures
      </button>
    </div>
  )
}
