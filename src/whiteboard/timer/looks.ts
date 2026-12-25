import type { ComponentType } from 'react'
import { Echidna } from './Echidna.tsx'
import { Blocks, Circle, Finished, type PictureProps } from './Pictures.tsx'
import type { PictureName } from './running.ts'
import { Sunset } from './Sunset.tsx'

/** The ways to show time passing. One without an `Ending` draws its own. */
export const LOOKS: Record<PictureName, { Picture: ComponentType<PictureProps>; Ending?: ComponentType }> = {
  circle: { Picture: Circle, Ending: Finished },
  blocks: { Picture: Blocks, Ending: Finished },
  echidna: { Picture: Echidna },
  sunset: { Picture: Sunset },
}
