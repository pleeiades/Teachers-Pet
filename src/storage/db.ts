import Dexie, { type Table } from 'dexie'
import type { TimerChoices } from '../whiteboard/timer/running.ts'
import type { NoiseSettings } from '../whiteboard/noise/level.ts'
import type { Asset, Item, Student } from './types.ts'

export interface Settings {
  /** When the last backup's contents were read, not when the file was saved. */
  lastBackupAt: number
  /** Lets later backups use the same words. The words themselves are never stored. */
  backupKey: { key: CryptoKey; salt: Uint8Array<ArrayBuffer> }
  /** How a student's full-screen view is left. The PIN only slows a child down. It protects nothing. */
  studentView: { pin: string | null }
  /** How the last visual timer was set up. What the class was doing isn't kept. */
  timer: TimerChoices
  /** The teacher's choices for the noise meter. Never anything it heard. */
  noise: NoiseSettings
}

class TeachersPetDatabase extends Dexie {
  items!: Table<Item, string>
  students!: Table<Student, string>
  assets!: Table<Asset, string>
  settings!: Table<{ key: keyof Settings; value: unknown }, string>

  constructor() {
    super('teachers-pet')
    // Never edit a released version. Add a new one below it.
    this.version(1).stores({
      items: 'id, kind, updatedAt, *assetIds',
      students: 'id, name',
      assets: 'id, touchedAt',
      settings: 'key',
    })
  }
}

export const db = new TeachersPetDatabase()

export async function getSetting<K extends keyof Settings>(key: K): Promise<Settings[K] | null> {
  const row = await db.settings.get(key)
  return (row?.value as Settings[K] | undefined) ?? null
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
  await db.settings.put({ key, value })
}
