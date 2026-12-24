import type { DataByKind, Kind } from '../tools/models.ts'

/** One saved piece of work. The ID is permanent and says nothing about who made it. */
export type Item<K extends Kind = Kind> = {
  [P in K]: {
    id: string
    kind: P
    title: string
    /** A link to a student record. The name itself is never copied into the work. */
    studentId: string | null
    data: DataByKind[P]
    /** Worked out from `data` on every save, so unused pictures can be found. */
    assetIds: string[]
    createdAt: number
    updatedAt: number
  }
}[K]

export interface Student {
  id: string
  name: string
  createdAt: number
  updatedAt: number
}

export const ASSET_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'audio/mpeg'] as const
export type AssetType = (typeof ASSET_TYPES)[number]

/** A picture or sound, stored once however many times it is used. */
export interface Asset {
  /** SHA-256 of the contents. */
  id: string
  type: AssetType
  bytes: ArrayBuffer
  /** When it was last added or let go. Clean-up leaves recent ones alone. */
  touchedAt: number
}
