import { AssetImage } from '../../storage/AssetImage.tsx'
import type { StoryPage } from './model.ts'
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
  const setPhoto = ([image]: string[]) => onEdit({ image: image!, arasaacId: null })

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

      <div className="mt-4 grid gap-4 sm:grid-cols-[15rem_1fr]">
        <div>
          {page.image ? (
            <>
              <div className="flex h-48 items-center justify-center overflow-hidden rounded-md bg-room sm:h-44">
                <AssetImage id={page.image} alt={`Photo${sentence.value ? '' : ` on page ${number}`}`} className="h-full w-full object-contain" />
              </div>
              <div className="mt-2 flex gap-2">
                <PhotoButton className="button button-small flex-1" onPhotos={setPhoto}>
                  Change{forPage}
                </PhotoButton>
                <button
                  className="button button-small flex-1"
                  aria-label={`Remove the photo from page ${number}`}
                  onClick={() => void onEdit({ image: null, arasaacId: null })}
                >
                  Remove
                </button>
              </div>
            </>
          ) : (
            <PhotoButton className="story-photo-space" onPhotos={setPhoto}>
              <span>Add a photo{forPage}</span>
            </PhotoButton>
          )}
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
    </li>
  )
}
