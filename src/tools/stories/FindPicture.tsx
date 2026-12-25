import { Dialog } from '../../app/Dialog.tsx'
import { attempt } from '../../app/toast.ts'
import { PicturePicker } from '../../library/PicturePicker.tsx'
import type { StoryPage } from './model.ts'

/** Finds a picture for one page of a story, and closes once one is chosen. */
export function FindPicture({
  page,
  number,
  writing,
  onEdit,
  onClose,
}: {
  page: StoryPage
  number: number
  writing: string
  onEdit: (change: Partial<StoryPage>) => Promise<void>
  onClose: () => void
}) {
  const label = `Picture for page ${number}`
  return (
    <Dialog label={label} className="dialog-tall" onClose={onClose}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{label}</h2>
        <button className="button button-small" onClick={onClose}>
          Close
        </button>
      </div>
      {writing.trim() && <p className="mb-4 line-clamp-3 border-l-4 border-line pl-3 wrap-anywhere">{writing}</p>}
      <PicturePicker
        writing={writing}
        chosen={page.arasaacId}
        onPick={async ({ image, arasaacId }) => {
          await attempt(() => onEdit({ image, arasaacId }), 'The picture couldn’t be added.')
          onClose()
        }}
      />
    </Dialog>
  )
}
