import { useLiveQuery } from 'dexie-react-hooks'
import { attempt } from '../app/toast.ts'
import { PageTitle } from '../app/Page.tsx'
import { itemHref } from '../app/router.ts'
import { listItems } from '../storage/items.ts'
import { ItemRow } from './ItemRow.tsx'
import type { Tool } from './registry.ts'

export function ToolPage({ tool }: { tool: Tool }) {
  const items = useLiveQuery(() => listItems(tool.kind), [tool.kind])
  const { create } = tool

  const startNew = async () => {
    const id = await attempt(create!, `The new ${tool.noun} couldn’t be saved.`)
    if (id) location.hash = itemHref(tool, id)
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <PageTitle tab={`${tool.name} | Teacher’s Pet`}>{tool.name}</PageTitle>
          <p className="mt-2 max-w-prose text-quiet">{tool.description}</p>
        </div>
        {create && (
          <button className="button button-main" onClick={startNew}>
            New {tool.noun}
          </button>
        )}
      </div>
      <div className="mt-6 h-2 rounded-sm" style={{ background: tool.colour }} />

      {!create && (
        <p className="mt-6 max-w-prose">
          <strong>This tool is still being built.</strong> Work you restore from a backup is kept safe here
          until it’s ready.
        </p>
      )}
      {create && items?.length === 0 && (
        <p className="mt-6">Nothing here yet. Press “New {tool.noun}” to make your first one.</p>
      )}
      <ul className="mt-2">
        {items?.map((item) => (
          <ItemRow key={item.id} item={item} tool={tool} />
        ))}
      </ul>
    </>
  )
}
