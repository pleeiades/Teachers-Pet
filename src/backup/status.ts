import { useLiveQuery } from 'dexie-react-hooks'
import { db, getSetting } from '../storage/db.ts'

const WEEK = 7 * 24 * 60 * 60 * 1000

export interface BackupStatus {
  itemCount: number
  lastBackupAt: number | null
  /** Pieces of work saved or changed since the last backup. */
  waiting: number
  /** Time to remind the teacher. */
  due: boolean
}

export async function readBackupStatus(now = Date.now()): Promise<BackupStatus> {
  const lastBackupAt = await getSetting('lastBackupAt')
  const itemCount = await db.items.count()
  const waiting =
    lastBackupAt === null ? itemCount : await db.items.where('updatedAt').above(lastBackupAt).count()
  return {
    itemCount,
    lastBackupAt,
    waiting,
    due: waiting > 0 && (lastBackupAt === null || now - lastBackupAt > WEEK),
  }
}

export function useBackupStatus(): BackupStatus | undefined {
  return useLiveQuery(() => readBackupStatus())
}
