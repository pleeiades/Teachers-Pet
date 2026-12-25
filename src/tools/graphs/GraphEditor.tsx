import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { PageTitle } from '../../app/Page.tsx'
import { attempt, showToast } from '../../app/toast.ts'
import { deliverFile } from '../../backup/deliver.ts'
import { db } from '../../storage/db.ts'
import type { Item } from '../../storage/types.ts'
import { AimlineDialog, ChangeDialog, ScoreDialog, type Change } from './dialogs.tsx'
import { describeLatest } from './describe.ts'
import { GraphDetails } from './GraphDetails.tsx'
import { hasAnything } from './Graph.tsx'
import { GraphView } from './GraphView.tsx'
import { AimlineSection, ChangesSection, ScoresSection } from './sections.tsx'
import type { Score, ScoreList } from './records.ts'

export type OpenDialog =
  | { type: 'score'; existing?: { list: ScoreList; score: Score } }
  | { type: 'aimline' }
  | { type: 'change'; existing?: Change }

export function GraphEditor({ item }: { item: Item<'graph'> }) {
  const [open, setOpen] = useState<OpenDialog | null>(null)
  const student = useLiveQuery(async () => (await db.students.get(item.studentId ?? '')) ?? null, [item.studentId])
  if (student === undefined) return null

  const { data } = item
  const name = student?.name ?? 'No student'
  const close = () => setOpen(null)
  const subtitle = [...new Set([item.title, data.measure, data.group].filter(Boolean))].join(', ')

  return (
    <>
      <a href="#/graphs" className="link inline-flex min-h-11 items-center">
        All graphs
      </a>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {/* The tab's title goes into browser history, which may sync, so it leaves out the name. */}
          <PageTitle tab="Progress graph | Teacher’s Pet" className="wrap-anywhere">
            {name}
          </PageTitle>
          <p className="mt-1 text-quiet wrap-anywhere">{subtitle}</p>
        </div>
        <div className="flex w-full gap-3 sm:w-auto">
          <DownloadButton name={name} item={item} />
          <button className="button button-main flex-1 whitespace-nowrap" onClick={() => setOpen({ type: 'score' })}>
            Add a score
          </button>
        </div>
      </div>

      <div className="mt-6">
        <GraphView name={name} data={data} />
        <p className="mt-3 font-semibold">{describeLatest(data)}</p>
      </div>

      <div className="mt-10 grid items-start gap-10 lg:grid-cols-2 lg:gap-14">
        <ScoresSection item={item} onOpen={setOpen} />
        <div className="grid gap-10">
          <AimlineSection item={item} onOpen={setOpen} />
          <ChangesSection item={item} onOpen={setOpen} />
        </div>
      </div>
      <GraphDetails item={item} name={student?.name ?? ''} />

      {open?.type === 'score' && <ScoreDialog graphId={item.id} existing={open.existing} onClose={close} />}
      {open?.type === 'aimline' && <AimlineDialog graphId={item.id} data={data} onClose={close} />}
      {open?.type === 'change' && <ChangeDialog graphId={item.id} existing={open.existing} onClose={close} />}
    </>
  )
}

function DownloadButton({ name, item }: { name: string; item: Item<'graph'> }) {
  const [busy, setBusy] = useState(false)

  const download = async () => {
    setBusy(true)
    await attempt(async () => {
      const { graphPdf } = await import('./pdf.ts')
      const file = await graphPdf({ name, title: item.title, data: item.data })
      if (await deliverFile(file)) showToast('Your PDF is ready.')
    }, 'The PDF couldn’t be made.')
    setBusy(false)
  }

  return (
    <button className="button flex-1 whitespace-nowrap" onClick={download} disabled={busy || !hasAnything(item.data)}>
      {busy ? 'Making PDF…' : 'Download PDF'}
    </button>
  )
}
