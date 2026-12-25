import { useLiveQuery } from 'dexie-react-hooks'
import { PageTitle } from '../app/Page.tsx'
import { describeDay } from '../app/dates.ts'
import { itemHref } from '../app/router.ts'
import { recentItems } from '../storage/items.ts'
import { isStudentRecord } from '../storage/sensitivity.ts'
import { TOOLS, toolFor } from '../tools/registry.ts'
import { SafeKeeping } from './SafeKeeping.tsx'
import { Tray } from './Tray.tsx'
import { Whiteboards } from './Whiteboards.tsx'

export function Home() {
  const recent = useLiveQuery(() => recentItems(5, (item) => !isStudentRecord(item)))
  return (
    <>
      <PageTitle tab="Teacher’s Pet">What do you need today?</PageTitle>
      <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-4 md:gap-x-6 lg:grid-cols-5">
        {TOOLS.map((tool) => (
          <li key={tool.kind} className="flex">
            <Tray tool={tool} />
          </li>
        ))}
      </ul>

      <Whiteboards />

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-16">
        <section aria-labelledby="recent">
          <h2 id="recent" className="text-xl font-bold">
            Pick up where you left off
          </h2>
          {recent?.length === 0 && (
            <p className="mt-3 max-w-prose text-quiet">
              Your five most recent pieces of work will be listed here. Progress graphs, Social Stories and
              worksheets with answers are left out, in case the class can see this screen.
            </p>
          )}
          <ul className="mt-3">
            {recent?.map((item) => {
              const tool = toolFor(item.kind)
              return (
                <li key={item.id} className="border-b border-line">
                  <a href={itemHref(tool, item.id)} className="group flex min-h-16 items-center gap-4 py-2">
                    <span className="h-9 w-2 shrink-0 rounded-sm" style={{ background: tool.colour }} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold wrap-anywhere underline-offset-4 group-hover:underline">
                        {item.title}
                      </span>
                      <span className="block text-sm text-quiet">
                        {tool.noun[0]!.toUpperCase() + tool.noun.slice(1)}, changed {describeDay(item.updatedAt)}
                      </span>
                    </span>
                  </a>
                </li>
              )
            })}
          </ul>
        </section>
        <SafeKeeping />
      </div>
    </>
  )
}
