import { db, setSetting } from '../storage/db.ts'
import { MAX_TITLE } from '../storage/items.ts'
import { protectStorage } from '../storage/protection.ts'
import type { Item } from '../storage/types.ts'
import { unpack, type BackupContents } from './contents.ts'
import { BackupError, open } from './format.ts'

/** What to do with work that is on this device and in the backup, but differs. */
export type ClashChoice = 'keep-both' | 'use-newest' | 'keep-mine'

export interface RestorePlan {
  /** In the backup, not on this device. */
  added: Item[]
  /** The same in both. */
  unchanged: Item[]
  /** In both, but changed since. */
  clashes: { mine: Item; theirs: Item }[]
}

export async function openBackup(file: Blob, words: string): Promise<BackupContents> {
  const contents = await unpack(await open(file, words))
  await checkImagesOpen(contents)
  return contents
}

/** The browser must be able to draw every picture, or the file is refused. */
async function checkImagesOpen(contents: BackupContents): Promise<void> {
  if (typeof createImageBitmap === 'undefined') return
  for (const asset of contents.assets) {
    if (!asset.type.startsWith('image/')) continue
    try {
      const bitmap = await createImageBitmap(new Blob([asset.bytes], { type: asset.type }))
      bitmap.close()
    } catch (cause) {
      throw new BackupError('damaged', { cause })
    }
  }
}

export async function planRestore(contents: BackupContents): Promise<RestorePlan> {
  const plan: RestorePlan = { added: [], unchanged: [], clashes: [] }
  const saved = await db.items.bulkGet(contents.items.map((item) => item.id))
  contents.items.forEach((theirs, i) => {
    const mine = saved[i]
    if (!mine) plan.added.push(theirs)
    else if (mine.updatedAt === theirs.updatedAt) plan.unchanged.push(theirs)
    else plan.clashes.push({ mine, theirs })
  })
  return plan
}

/** All of it is saved or none of it is. Returns how many items were written. */
export async function applyRestore(contents: BackupContents, choice: ClashChoice): Promise<number> {
  const written = await db.transaction('rw', [db.items, db.students, db.assets, db.settings], async () => {
    const wasEmpty = (await db.items.count()) === 0
    // Worked out again here, in case something changed while the teacher was choosing.
    const plan = await planRestore(contents)
    const toWrite = [...plan.added]
    for (const { mine, theirs } of plan.clashes) {
      if (choice === 'keep-both') toWrite.push(asCopy(theirs))
      if (choice === 'use-newest' && theirs.updatedAt > mine.updatedAt) toWrite.push(theirs)
    }

    const now = Date.now()
    await db.assets.bulkPut(contents.assets.map((asset) => ({ ...asset, touchedAt: now })))
    await restoreStudents(contents, choice)
    await db.items.bulkPut(toWrite)
    // Everything on a freshly filled device is in the file it came from.
    if (wasEmpty) await setSetting('lastBackupAt', contents.createdAt)
    return toWrite.length
  })
  void protectStorage()
  return written
}

function asCopy(item: Item): Item {
  const suffix = ' (from backup)'
  return {
    ...item,
    id: crypto.randomUUID(),
    title: item.title.slice(0, MAX_TITLE - suffix.length) + suffix,
    updatedAt: Date.now(), // The copy itself isn't in any backup yet.
  }
}

/** A student is one person, so there is never a second copy. Only "use newest" can change a name. */
async function restoreStudents(contents: BackupContents, choice: ClashChoice): Promise<void> {
  const saved = await db.students.bulkGet(contents.students.map((s) => s.id))
  const toWrite = contents.students.filter((theirs, i) => {
    const mine = saved[i]
    return !mine || (choice === 'use-newest' && theirs.updatedAt > mine.updatedAt)
  })
  await db.students.bulkPut(toWrite)
}
