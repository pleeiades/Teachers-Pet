import { useState } from 'react'
import { AssetImage } from '../../storage/AssetImage.tsx'
import type { StoryPage } from './model.ts'
import { FindPicture } from './FindPicture.tsx'
import { PhotoButton } from './PhotoButton.tsx'
import { useDraft } from '../../app/useDraft.ts'

/** Long enough for several sentences. Backups may hold more. */
const MAX_SENTENCE = 500

export const moveButtonId = (id: string, by: -1 | 1) => `move-${by}-${id}`

export function PageCard({
  page,
  number,
  total,
  startTyping,
  onEdit,
  onMove,
  onDelete,
}: {
  page: StoryPage
  number: number
  total: number
  startTyping: boolean
  onEdit: (change: Partial<StoryPage>) => Promise<void>
  onMove: (by: -1 | 1) => void
  onDelete: () => void
}) {
  const sentence = useDraft(page.sentence, (value) => onEdit({ sentence: value }), 'Your last change wasn’t saved.')
  const forPage = <span className="sr-only"> for page {number}</span>
  const [finding, setFinding] = useState(false)

  return (
    <li className="rounded-lg border border-line bg-paper p-4 md:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">
          Page {number}
          <span className="font-normal text-quiet"> of {total}</span>
        </h2>
        <div className="flex gap-2" role="group" aria-label={`Actions for page ${number}`}>
          {([-1, 1] as const).map((by) => (
            <button
              key={by}
              id={moveButtonId(page.id, by)}
              className="button button-small"
              disabled={by < 0 ? number === 1 : number === total}
              aria-label={`Move page ${number} ${by < 0 ? 'up' : 'down'}`}
              onClick={() => onMove(by)}
            >
              {by < 0 ? 'Up' : 'Down'}
            </button>
          ))}
          <button className="button button-small" aria-label={`Delete page ${number}`} onClick={onDelete}>
            Delete
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[17rem_1fr]">
        <div>
          <div className={`story-picture ${page.image ? '' : 'story-picture-empty'}`}>
            {page.image ? (
              <AssetImage id={page.image} alt={`Picture${sentence.value ? '' : ` on page ${number}`}`} className="h-full w-full object-contain" />
            ) : (
              'No picture yet'
            )}
          </div>
          {/* The same buttons with or without a picture, so focus has somewhere to return to. */}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button className="button button-small" onClick={() => setFinding(true)}>
              Find a picture{forPage}
            </button>
            <PhotoButton className="button button-small" onPhotos={([image]) => onEdit({ image: image!, arasaacId: null })}>
              Add a photo{forPage}
            </PhotoButton>
            {page.image && (
              <button
                className="button button-small col-span-2"
                aria-label={`Remove the picture from page ${number}`}
                onClick={() => void onEdit({ image: null, arasaacId: null })}
              >
                Remove
              </button>
            )}
          </div>
        </div>
        <label className="flex flex-col">
          <span className="mb-1 font-semibold">
            Words<span className="sr-only"> on page {number}</span>
          </span>
          <textarea
            {...sentence}
            autoFocus={startTyping}
            maxLength={Math.max(MAX_SENTENCE, page.sentence.length)}
            rows={4}
            className="field flex-1 text-lg"
          />
        </label>
      </div>
      {finding && (
        <FindPicture page={page} number={number} writing={sentence.value} onEdit={onEdit} onClose={() => setFinding(false)} />
      )}
    </li>
  )
}
