import { db, setSetting } from '../storage/db.ts'
import { pack, type BackupContents } from './contents.ts'
import { seal, type BackupKey } from './format.ts'

export interface ReadyBackup {
  file: File
  /** When the contents were read. Work changed after this isn't in the file. */
  takenAt: number
}

async function readEverything(): Promise<BackupContents> {
  return db.transaction('r', db.items, db.students, db.assets, async () => {
    const createdAt = Date.now()
    const [items, students] = await Promise.all([db.items.toArray(), db.students.toArray()])
    const used = [...new Set(items.flatMap((item) => item.assetIds))]
    const found = await db.assets.bulkGet(used)
    const assets = found.map((asset) => {
      // Better to stop than hand over a backup that can't be restored.
      if (!asset) throw new Error('A picture or sound used in saved work is missing.')
      return { id: asset.id, type: asset.type, bytes: asset.bytes }
    })
    return { createdAt, items, students, assets }
  })
}

export async function makeBackup(key: BackupKey): Promise<ReadyBackup> {
  const contents = await readEverything()
  const sealed = await seal(pack(contents), key)
  const day = new Date(contents.createdAt).toLocaleDateString('en-CA') // YYYY-MM-DD in local time
  return {
    file: new File([sealed], `teachers-pet-backup-${day}.tpbackup`, { type: sealed.type }),
    takenAt: contents.createdAt,
  }
}

export function markBackedUp(backup: ReadyBackup): Promise<void> {
  return setSetting('lastBackupAt', backup.takenAt)
}
