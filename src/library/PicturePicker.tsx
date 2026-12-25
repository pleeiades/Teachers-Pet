import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { pictureUrl, savePicture } from './download.ts'
import { savePhoto } from './photo.ts'
import { loadLibrary, searchPictures, wordsWithPictures, type Library, type Picture } from './search.ts'

export interface PickedPicture {
  /** The stored picture's asset ID. */
  image: string
  /** ARASAAC's number for it, or null for the teacher's own. */
  arasaacId: number | null
  /** The library's name for it. Blank for the teacher's own. */
  name: string
}

const FIRST = 12
const MOST = 60
const MOST_WORDS = 10

/**
 * Finds a library picture for a word, or takes the teacher's own. The search
 * follows `word` until the teacher searches for something else.
 *
 * For a whole sentence, pass it as `writing` instead. Its words are offered to press, and
 * nothing is looked up until one is, because the web host sees which pictures are shown.
 */
export function PicturePicker({
  word = '',
  writing = '',
  chosen,
  onPick,
}: {
  word?: string
  writing?: string
  /** The library's number for the picture in use, or several. */
  chosen: number | null | readonly (number | null)[]
  onPick: (picture: PickedPicture) => void
}) {
  const library = useLibrary()
  const [ownSearch, setOwnSearch] = useState<string | null>(null)
  const [limit, setLimit] = useState(FIRST)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const latest = useRef(0)

  const query = useDeferredValue(ownSearch ?? word).trim()
  const results = useMemo(
    () => (library.entries ? searchPictures(library.entries, query, MOST) : []),
    [library.entries, query],
  )

  const offered = useMemo(
    () => (library.entries && writing ? wordsWithPictures(library.entries, writing, MOST_WORDS) : []),
    [library.entries, writing],
  )

  const search = (words: string) => {
    setOwnSearch(words)
    setLimit(FIRST)
  }

  const pick = async (save: () => Promise<string>, arasaacId: number | null, name: string, failed: string) => {
    const turn = ++latest.current
    setBusy(true)
    setProblem(null)
    try {
      const image = await save()
      // A slow picture must not replace one chosen after it.
      if (turn === latest.current) onPick({ image, arasaacId, name })
    } catch (error) {
      console.warn(error)
      if (turn === latest.current) setProblem(failed)
    } finally {
      if (turn === latest.current) setBusy(false)
    }
  }

  return (
    <div>
      <label className="block">
        <span className="font-semibold">Find a picture</span>
        <input
          type="search"
          className="field mt-1"
          value={ownSearch ?? word}
          maxLength={80}
          placeholder="Try dog, happy or lunch"
          autoCapitalize="none"
          onChange={(event) => search(event.target.value)}
        />
      </label>

      {offered.length > 0 && (
        <div role="group" aria-label="Words from this page" className="mt-3 flex flex-wrap gap-2">
          {offered.map((words) => (
            <button
              key={words}
              type="button"
              aria-pressed={query === words}
              className="button button-small aria-pressed:border-kingfisher aria-pressed:ring-2 aria-pressed:ring-kingfisher"
              onClick={() => search(words)}
            >
              {words}
            </button>
          ))}
        </div>
      )}

      <p role="status" className="mt-2 min-h-6 text-sm text-quiet">
        {library.failed
          ? 'The picture search couldn’t open. Close this and try again.'
          : !query
            ? offered.length > 0
              ? 'Press a word from this page, or type your own.'
              : 'Type a word to see pictures for it.'
            : !library.entries
              ? 'Looking…'
              : results.length === 0
                ? `No pictures for “${query}”. Try a simpler word, or use your own picture.`
                : busy
                  ? 'Adding the picture…'
                  : 'Press a picture to use it.'}
      </p>
      {problem && (
        <p role="alert" className="mt-1 font-semibold text-alert">
          {problem}
        </p>
      )}

      {results.length > 0 && (
        <ul aria-label="Pictures" className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
          {results.slice(0, limit).map((picture) => (
            <li key={picture.id}>
              <Result
                picture={picture}
                chosen={Array.isArray(chosen) ? chosen.includes(picture.id) : picture.id === chosen}
                onPick={() =>
                  void pick(
                    () => savePicture(picture.id),
                    picture.id,
                    picture.name,
                    'That picture couldn’t be added. Check the internet and try again.',
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {results.length > limit && (
          <button type="button" className="button button-small" onClick={() => setLimit(MOST)}>
            Show more pictures
          </button>
        )}
        <label className="button button-small cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3">
          Use my own picture
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) {
                void pick(() => savePhoto(file), null, '', 'That file couldn’t be used. Choose a JPEG, PNG or WebP picture.')
              }
            }}
          />
        </label>
      </div>
    </div>
  )
}

function Result({ picture, chosen, onPick }: { picture: Picture; chosen: boolean; onPick: () => void }) {
  const [missing, setMissing] = useState(false)
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onPick}
      className="flex w-full flex-col items-center gap-1 rounded-md border-2 border-line bg-paper p-1.5 hover:border-ink aria-pressed:border-kingfisher aria-pressed:ring-2 aria-pressed:ring-kingfisher"
    >
      {missing ? (
        <span className="flex aspect-square w-full items-center justify-center text-center text-xs text-quiet">
          Needs internet to show
        </span>
      ) : (
        <img
          src={pictureUrl(picture.id)}
          alt=""
          loading="lazy"
          className="aspect-square w-full object-contain"
          onError={() => setMissing(true)}
        />
      )}
      <span className="line-clamp-2 w-full text-center text-sm leading-tight wrap-anywhere">{picture.name}</span>
    </button>
  )
}

function useLibrary() {
  const [state, setState] = useState<{ entries?: Library; failed?: boolean }>({})
  useEffect(() => {
    let gone = false
    loadLibrary().then(
      (entries) => !gone && setState({ entries }),
      () => !gone && setState({ failed: true }),
    )
    return () => {
      gone = true
    }
  }, [])
  return state
}
