import { useSyncExternalStore } from 'react'
import { TOOLS, type Tool } from '../tools/registry.ts'

/**
 * Pages live after the # in the address. The server then only ever serves one
 * page, and never sees which piece of work a teacher has open.
 */
export type Route =
  | { page: 'home' }
  | { page: 'backup' }
  | { page: 'feedback' }
  | { page: 'tool'; tool: Tool }
  | { page: 'item'; tool: Tool; id: string }
  | { page: 'missing' }

export function parseRoute(hash: string): Route {
  const [first = '', second, ...rest] = hash.replace(/^#?\/?/, '').split('/')
  if (rest.length > 0) return { page: 'missing' }
  if (first === '') return { page: 'home' }
  if (first === 'backup' && !second) return { page: 'backup' }
  if (first === 'feedback' && !second) return { page: 'feedback' }
  const tool = TOOLS.find((t) => t.path === first)
  if (!tool) return { page: 'missing' }
  return second ? { page: 'item', tool, id: second } : { page: 'tool', tool }
}

function subscribe(onChange: () => void) {
  addEventListener('hashchange', onChange)
  return () => removeEventListener('hashchange', onChange)
}

export function useHash(): string {
  return useSyncExternalStore(subscribe, () => location.hash)
}

export const toolHref = (tool: Tool) => `#/${tool.path}`
export const itemHref = (tool: Tool, id: string) => `#/${tool.path}/${id}`
