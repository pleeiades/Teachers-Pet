import { useState } from 'react'
import { Choice } from '../../app/Choice.tsx'
import { count } from '../../app/dates.ts'
import { attempt } from '../../app/toast.ts'
import { changeItem } from '../../storage/items.ts'
import type { Item } from '../../storage/types.ts'
import { MakeBoard } from './MakeBoard.tsx'
import { WORKSHEETS, type PrintChoices, type WorksheetKind } from './model.ts'
import { PrintPreview } from './PrintPreview.tsx'
import { SHAPES } from './shapes.ts'
import { needPictures, type Printable } from './sheets.ts'

const MAKES = { board: 'Talking board', cards: 'Flash cards', wall: 'Word wall', worksheets: 'Worksheets' }

const SHEETS: Record<WorksheetKind, { name: string; support: string }> = {
  match: { name: 'Match', support: 'Most support. Draw a line from each picture to its word.' },
  trace: { name: 'Trace', support: 'Trace each word in Queensland handwriting, then write it.' },
  write: { name: 'Write', support: 'Write the word for each picture, using a word box.' },
  sentences: { name: 'Sentences', support: 'Least support. Fill the gap, or write a sentence.' },
}

export function MakeSection({ item }: { item: Item<'topic'> }) {
  const [make, setMake] = useState<keyof typeof MAKES>('board')
  return (
    <section aria-labelledby="make" className="mt-12">
      <h2 id="make" className="text-2xl font-bold">
        Make something with these words
      </h2>
      <div className="make-choice mt-3 max-w-3xl">
        <Choice label="What do you need?" value={make} options={MAKES} onChange={setMake} />
      </div>
      <div className="mt-6">{make === 'board' ? <MakeBoard item={item} /> : <MakePrint key={make} item={item} what={make} />}</div>
    </section>
  )
}

function MakePrint({ item, what }: { item: Item<'topic'>; what: Printable }) {
  const { print } = item.data
  const choose = (change: (latest: PrintChoices) => Partial<PrintChoices>) =>
    void attempt(
      () => changeItem(item.id, 'topic', (data) => ({ ...data, print: { ...data.print, ...change(data.print) } })),
      'Your choice wasn’t saved.',
    )
  const without = needPictures(item.data, what)

  return (
    <div className="grid gap-8 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="grid content-start gap-5">
        {what === 'cards' && (
          <>
            <Choice
              label="Picture and word"
              value={print.cardStyle}
              options={{ together: 'On one card', apart: 'On separate cards' }}
              onChange={(cardStyle) => choose(() => ({ cardStyle }))}
            />
            {print.cardStyle === 'apart' && (
              <p className="-mt-3 text-sm text-quiet">Cut them out for a matching or memory game.</p>
            )}
            <Choice
              label="Cards on each sheet"
              value={print.cardSize}
              options={{ large: '4 large', small: '8 small' }}
              onChange={(cardSize) => choose(() => ({ cardSize }))}
            />
          </>
        )}
        {what === 'wall' && <p>Big words to cut into strips and pin up, in alphabetical order.</p>}
        {what === 'worksheets' && <PickWorksheets chosen={print.worksheets} choose={choose} />}
        <Choice
          label="Lettering"
          value={print.lettering}
          options={{ plain: 'Plain', handwriting: 'Queensland handwriting' }}
          onChange={(lettering) => choose(() => ({ lettering }))}
        />
        {without.length > 0 && (
          <p className="border-l-4 border-alert pl-4">
            <strong>{count(without.length, 'word has', 'words have')} no picture:</strong>{' '}
            {without.map((entry) => entry.word.trim()).join(', ')}.{' '}
            {what === 'cards' ? 'Separate cards need one,' : 'Match and Write need one,'} so{' '}
            {without.length === 1 ? 'it’s' : 'they’re'} left out there.
          </p>
        )}
      </div>
      <PrintPreview item={item} what={what} />
    </div>
  )
}

function PickWorksheets({
  chosen,
  choose,
}: {
  chosen: WorksheetKind[]
  choose: (change: (latest: PrintChoices) => Partial<PrintChoices>) => void
}) {
  return (
    <fieldset>
      <legend className="font-semibold">Which worksheets?</legend>
      <p className="mt-1 text-sm text-quiet">
        Every sheet teaches the same words. A small shape in the corner tells you which is which, without telling
        students who has more support.
      </p>
      <ul className="mt-2">
        {WORKSHEETS.map((kind) => (
          <li key={kind} className="border-b border-line">
            <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
              <input
                type="checkbox"
                className="size-6 shrink-0 accent-ink"
                checked={chosen.includes(kind)}
                onChange={(event) => {
                  const { checked } = event.target
                  choose(({ worksheets }) => ({
                    worksheets: WORKSHEETS.filter((other) => (other === kind ? checked : worksheets.includes(other))),
                  }))
                }}
              />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{SHEETS[kind].name}</span>
                <span className="block text-sm text-quiet">{SHEETS[kind].support}</span>
              </span>
              <svg viewBox="0 0 24 24" role="img" aria-label={`Marked with a ${SHAPES[kind].name}`} className="size-6 shrink-0">
                <path d={SHAPES[kind].path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}
