import type { ComponentType } from 'react'

/**
 * Something the whole class watches on the whiteboard. These aren't tools: they
 * make no saved work, so they stay out of the trays, the database and backups.
 */
export interface WhiteboardScreen {
  path: string
  name: string
  description: string
  /** A small drawing for the home page. Purely visual, since the name is beside it. */
  Picture: ComponentType
  Page: ComponentType
}

export const SCREENS: readonly WhiteboardScreen[] = []

export const screenHref = (screen: WhiteboardScreen) => `#/${screen.path}`
