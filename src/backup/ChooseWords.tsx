import { useState, type SubmitEvent } from 'react'
import { tidyWords } from './format.ts'
import { suggestWords } from './words.ts'

const SHORTEST = 14

interface Props {
  /** True when earlier backups already use other words. */
  replacing: boolean
  onChosen: (words: string) => void
  onCancel?: () => void
}

export function ChooseWords({ replacing, onChosen, onCancel }: Props) {
  const [suggested, setSuggested] = useState(() => suggestWords())
  const [own, setOwn] = useState<string | null>(null)
  const tooShort = own !== null && tidyWords(own).length < SHORTEST

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (!tooShort) onChosen(own ?? suggested)
  }

  return (
    <form onSubmit={submit} className="mt-4">
      {own === null ? (
        <>
          <p>Write these five secret words on paper. They unlock your backup.</p>
          <p
            data-testid="secret-words"
            className="mt-3 rounded-lg border-2 border-dashed border-quiet px-4 py-4 text-center text-xl font-bold [word-spacing:0.35em]"
          >
            {suggested}
          </p>
        </>
      ) : (
        <label className="block">
          Your own secret words, at least {SHORTEST} characters long. Avoid names and well-known phrases.
          <input
            autoFocus
            className="field mt-2"
            value={own}
            onChange={(event) => setOwn(event.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
        </label>
      )}
      <div className="mt-2 flex flex-wrap gap-x-5">
        <button
          type="button"
          className="link min-h-11"
          onClick={() => {
            setSuggested(suggestWords())
            setOwn(null)
          }}
        >
          {own === null ? 'Show different words' : 'Suggest words for me'}
        </button>
        {own === null && (
          <button type="button" className="link min-h-11" onClick={() => setOwn('')}>
            Use my own words
          </button>
        )}
      </div>
      <p className="mt-3 font-semibold">
        If you lose the words, the backup can’t be opened, and there’s no way to reset them.
        {replacing && ' Backups you’ve already made still need the old words.'}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button className="button button-main" disabled={tooShort}>
          I’ve written them down, save backup
        </button>
        {onCancel && (
          <button type="button" className="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
