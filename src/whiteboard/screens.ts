import type { ComponentType } from 'react'
import { TimerPicture } from './timer/Pictures.tsx'
import { TimerPage } from './timer/TimerPage.tsx'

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

export const SCREENS: readonly WhiteboardScreen[] = [
  {
    path: 'timer',
    name: 'Visual timer',
    description: 'Shows the class how long is left, and what’s next.',
    Picture: TimerPicture,
    Page: TimerPage,
  },
]

export const screenHref = (screen: WhiteboardScreen) => `#/${screen.path}`
