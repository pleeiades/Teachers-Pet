import { useState } from 'react'
import { PageTitle } from '../../app/Page.tsx'
import type { Item } from '../../storage/types.ts'
import { ACCEPT, useImport } from './useImport.ts'

export function StartScreen({ item, onOpened }: { item: Item<'worksheet'>; onOpened: () => void }) {
  const { add, progress, problem } = useImport(item)
  const open = async (files: File[]) => {
    if (await add(files)) onOpened()
  }
  const [over, setOver] = useState(false)

  return (
    <div className="mx-auto max-w-2xl">
      <a href="#/worksheets" className="link inline-flex min-h-11 items-center">
        Back to Fill-in worksheets
      </a>
      <PageTitle tab="New worksheet | Teacher’s Pet" className="mt-2">
        Choose a worksheet
      </PageTitle>
      <p className="mt-3">
        It becomes the background. You or a student can then place numbers, letters, words or ticks on top of it.
      </p>

      <div
        className={`mt-6 rounded-lg border-2 border-dashed p-6 text-center md:p-12 ${over ? 'border-ink bg-room' : 'border-quiet bg-paper'}`}
        onDragOver={(event) => {
          event.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault()
          setOver(false)
          void open([...event.dataTransfer.files])
        }}
      >
        <label className={`button button-main file-button ${progress ? 'opacity-60' : ''}`}>
          Choose a PDF or photo
          <input
            type="file"
            className="sr-only"
            accept={ACCEPT}
            multiple
            disabled={progress !== null}
            onChange={(event) => {
              const files = [...(event.target.files ?? [])]
              event.target.value = ''
              void open(files)
            }}
          />
        </label>
        <p className="mt-4 hidden text-quiet pointer-fine:block">or drop it here</p>
        <p className="mt-4 text-quiet pointer-fine:hidden">You can also take a photo of a paper worksheet.</p>
        <p role="status" className="mt-2 min-h-6 font-semibold">
          {progress}
        </p>
      </div>
      {problem && (
        <p role="alert" className="mt-4 border-l-4 border-alert pl-4 font-semibold text-alert">
          {problem}
        </p>
      )}

      <h2 className="mt-8 text-xl font-bold">If it’s a Word document</h2>
      <p className="mt-2">Save it as a PDF in Word first, then choose the PDF here.</p>
      <h2 className="mt-6 text-xl font-bold">Where it goes</h2>
      <p className="mt-2">
        Nowhere. A picture of each page is saved on this device, and the file itself isn’t kept.
      </p>
    </div>
  )
}
