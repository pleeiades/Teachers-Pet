import { useLiveQuery } from 'dexie-react-hooks'
import { count } from '../app/dates.ts'
import { toolHref } from '../app/router.ts'
import { listItems } from '../storage/items.ts'
import type { Tool } from '../tools/registry.ts'

export function Tray({ tool }: { tool: Tool }) {
  const items = useLiveQuery(() => listItems(tool.kind), [tool.kind])
  return (
    <a href={toolHref(tool)} className="tray w-full" style={{ '--tray': tool.colour }}>
      <span className="tray-papers" aria-hidden="true">
        {items?.slice(0, 3).map((item) => (
          <span key={item.id} className="tray-paper">
            <tool.Preview item={item} onHomePage />
          </span>
        ))}
      </span>
      <span className="tray-front">
        <span className="tray-card">
          <span className="tray-name">{tool.name}</span>
          <span className="mt-1 block text-sm text-quiet">
            {items && (items.length === 0 ? 'Empty' : count(items.length, tool.noun, plural(tool.noun)))}
          </span>
        </span>
      </span>
    </a>
  )
}

const plural = (noun: string) => (noun === 'story' ? 'stories' : `${noun}s`)
