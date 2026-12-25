import { assetIdsIn, type DataByKind, type Kind } from '../tools/models.ts'
import { db } from './db.ts'
import { protectStorage } from './protection.ts'
import type { Item } from './types.ts'

export const MAX_TITLE = 200

interface NewItem<K extends Kind> {
  kind: K
  title: string
  data: DataByKind[K]
  studentId?: string | null
}

export async function createItem<K extends Kind>(input: NewItem<K>): Promise<Item<K>> {
  const now = Date.now()
  const item = {
    id: crypto.randomUUID(),
    kind: input.kind,
    title: input.title.trim().slice(0, MAX_TITLE),
    studentId: input.studentId ?? null,
    data: input.data,
    assetIds: assetIdsIn(input.kind, input.data),
    createdAt: now,
    updatedAt: now,
  } as Item<K>
  await db.items.add(item as Item)
  void protectStorage()
  return item
}

export function getItem(id: string): Promise<Item | undefined> {
  return db.items.get(id)
}

export async function listItems<K extends Kind>(kind: K): Promise<Item<K>[]> {
  const items = await db.items.where('kind').equals(kind).toArray()
  return (items as Item<K>[]).sort((a, b) => b.updatedAt - a.updatedAt)
}

export function recentItems(count: number, include: (item: Item) => boolean = () => true): Promise<Item[]> {
  return db.items.orderBy('updatedAt').reverse().filter(include).limit(count).toArray()
}

/**
 * Changes an item's contents. `change` gets the latest saved copy inside a
 * transaction, so two quick edits can't overwrite each other.
 */
export async function changeItem<K extends Kind>(
  id: string,
  kind: K,
  change: (data: DataByKind[K]) => DataByKind[K],
): Promise<void> {
  await db.transaction('rw', db.items, async () => {
    const item = await db.items.get(id)
    if (!item || item.kind !== kind) throw new Error('This work is no longer saved on this device.')
    const data = change(item.data as DataByKind[K])
    await db.items.put({ ...item, data, assetIds: assetIdsIn(kind, data), updatedAt: Date.now() } as Item)
  })
}

export async function renameItem(id: string, title: string): Promise<void> {
  const trimmed = title.trim().slice(0, MAX_TITLE)
  if (trimmed) await db.items.update(id, { title: trimmed, updatedAt: Date.now() })
}

export async function duplicateItem(id: string): Promise<Item | null> {
  return db.transaction('rw', db.items, async () => {
    const original = await db.items.get(id)
    if (!original) return null
    const now = Date.now()
    const suffix = ' (copy)'
    const copy: Item = {
      ...original,
      id: crypto.randomUUID(),
      title: original.title.slice(0, MAX_TITLE - suffix.length) + suffix,
      createdAt: now,
      updatedAt: now,
    }
    await db.items.add(copy)
    return copy
  })
}

/**
 * Deletes an item and returns a function that puts it back. A student's name goes
 * with the last piece of work about them, so it isn't left behind on the device.
 */
export async function deleteItem(id: string): Promise<() => Promise<void>> {
  const deleted = await db.transaction('rw', db.items, db.assets, db.students, async () => {
    const item = await db.items.get(id)
    if (!item) return null
    // Restarts the clean-up wait, so the pictures are still there if this is undone.
    await db.assets.where('id').anyOf(item.assetIds).modify({ touchedAt: Date.now() })
    await db.items.delete(id)
    const { studentId } = item
    const student = studentId ? await db.students.get(studentId) : undefined
    const stillUsed = student && (await db.items.filter((other) => other.studentId === student.id).count()) > 0
    if (student && !stillUsed) await db.students.delete(student.id)
    return { item, student }
  })
  return async () => {
    if (!deleted) return
    const { item, student } = deleted
    await db.transaction('rw', db.items, db.students, async () => {
      if (student && !(await db.students.get(student.id))) await db.students.put(student)
      await db.items.put(item)
    })
  }
}
