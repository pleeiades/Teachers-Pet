import { useLiveQuery } from 'dexie-react-hooks'
import { PageTitle } from '../app/Page.tsx'
import { toolHref } from '../app/router.ts'
import { getItem } from '../storage/items.ts'
import type { Tool } from './registry.ts'

export function ItemPage({ tool, id }: { tool: Tool; id: string }) {
  // null means it isn't saved here, which is different from still loading.
  const item = useLiveQuery(async () => (await getItem(id)) ?? null, [id])
  if (item === undefined) return null

  if (!item || item.kind !== tool.kind) {
    return (
      <Message tool={tool} title={`This ${tool.noun} isn’t on this device`}>
        It may have been deleted, or made on another device. You can bring work across with a backup.
      </Message>
    )
  }
  if (!tool.Editor) {
    return (
      <Message tool={tool} title={item.title}>
        Your {tool.noun} is saved on this device. The screen for opening it is still being built.
      </Message>
    )
  }
  return <tool.Editor item={item} />
}

function Message({ tool, title, children }: { tool: Tool; title: string; children: React.ReactNode }) {
  return (
    <>
      <PageTitle tab={`${title} | Teacher’s Pet`} className="wrap-anywhere">
        {title}
      </PageTitle>
      <p className="mt-4 max-w-prose">{children}</p>
      <a href={toolHref(tool)} className="button mt-6">
        Back to {tool.name}
      </a>
    </>
  )
}
