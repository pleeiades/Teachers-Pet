import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { applyRestore, openBackup, planRestore } from '../src/backup/restore.ts'
import { makeBackupKey } from '../src/backup/format.ts'
import { makeBackup, markBackedUp } from '../src/backup/save.ts'
import { readBackupStatus } from '../src/backup/status.ts'
import { removeUnusedAssets, saveAsset } from '../src/storage/assets.ts'
import { db, getSetting } from '../src/storage/db.ts'
import { changeItem, createItem, deleteItem, duplicateItem, getItem, listItems, renameItem } from '../src/storage/items.ts'
import type { DataByKind } from '../src/tools/models.ts'
import { sampleContents } from './sample.ts'

const DAY = 86_400_000
const blankBoard = (): DataByKind['board'] => ({
  rows: 1,
  cols: 2,
  cells: [1, 2].map(() => ({ word: '', image: null, sound: null, arasaacId: null })),
})
const newBoard = (title = 'Farm') => createItem({ kind: 'board', title, data: blankBoard() })

beforeEach(() => Promise.all(db.tables.map((table) => table.clear())))

describe('saved work', () => {
  it('keeps both of two edits made at the same moment', async () => {
    const { id } = await newBoard()
    const setWord = (at: number, word: string) =>
      changeItem(id, 'board', (data) => ({
        ...data,
        cells: data.cells.map((cell, i) => (i === at ? { ...cell, word } : cell)),
      }))
    await Promise.all([setWord(0, 'cow'), setWord(1, 'hen')])
    const [board] = await listItems('board')
    expect(board!.data.cells.map((cell) => cell.word)).toEqual(['cow', 'hen'])
  })

  it('renames, copies and deletes, and can undo a delete', async () => {
    const board = await newBoard()
    await renameItem(board.id, '  Farm animals ')
    await renameItem(board.id, '   ')
    const copy = await duplicateItem(board.id)
    expect(copy).toMatchObject({ title: 'Farm animals (copy)', data: board.data })

    const undo = await deleteItem(board.id)
    expect(await getItem(board.id)).toBeUndefined()
    await undo()
    expect(await getItem(board.id)).toMatchObject({ title: 'Farm animals' })
  })
})

describe('pictures', () => {
  it('stores the same picture once and refuses other files', async () => {
    const { assets } = await sampleContents()
    const picture = new Blob([assets[0]!.bytes])
    expect(await saveAsset(picture)).toBe(await saveAsset(picture))
    expect(await db.assets.count()).toBe(1)
    await expect(saveAsset(new Blob(['<svg onload="x"/>'], { type: 'image/png' }))).rejects.toThrow()
  })

  it('cleans up only pictures that are unused and old', async () => {
    const { assets } = await sampleContents()
    const [used, unused] = await Promise.all(assets.slice(0, 2).map((a) => saveAsset(new Blob([a.bytes]))))
    const board = await newBoard()
    await changeItem(board.id, 'board', (data) => ({
      ...data,
      cells: data.cells.map((cell) => ({ ...cell, image: used! })),
    }))

    expect(await removeUnusedAssets()).toBe(0)
    expect(await removeUnusedAssets(Date.now() + 2 * DAY)).toBe(1)
    expect(await db.assets.get(unused!)).toBeUndefined()

    await db.assets.update(used!, { touchedAt: 0 })
    await deleteItem(board.id)
    expect(await removeUnusedAssets()).toBe(0) // The delete can still be undone.
  })
})

describe('backup and restore', () => {
  const secret = 'maple rocket tidy lantern'

  it('moves everything to an empty device', async () => {
    const contents = await sampleContents()
    await applyRestore(contents, 'keep-both')
    const { file, takenAt } = await makeBackup(await makeBackupKey(secret))
    const before = await db.items.toArray()
    await Promise.all(db.tables.map((table) => table.clear()))

    expect(await applyRestore(await openBackup(file, secret), 'keep-both')).toBe(6)
    expect(await db.items.toArray()).toEqual(before)
    expect(await db.students.toArray()).toEqual(contents.students)
    expect(await db.assets.count()).toBe(4)
    expect(await getSetting('lastBackupAt')).toBe(takenAt)
  })

  it('leaves unused pictures out of the file', async () => {
    const { assets } = await sampleContents()
    await saveAsset(new Blob([assets[0]!.bytes]))
    await newBoard()
    const { file } = await makeBackup(await makeBackupKey(secret))
    expect((await openBackup(file, secret)).assets).toEqual([])
  })

  it('stops if a picture has gone missing, instead of making a broken backup', async () => {
    await applyRestore(await sampleContents(), 'keep-both')
    await db.assets.clear()
    await expect(makeBackup(await makeBackupKey(secret))).rejects.toThrow('missing')
  })

  describe('when work differs from the backup', () => {
    const setUp = async (mineChangedAt: number) => {
      const contents = await sampleContents()
      await applyRestore(contents, 'keep-both')
      const { id, updatedAt } = contents.items[0]!
      await db.items.update(id, { title: 'My version', updatedAt: updatedAt + mineChangedAt })
      const plan = await planRestore(contents)
      expect([plan.added.length, plan.unchanged.length, plan.clashes.length]).toEqual([0, 5, 1])
      return { contents, id }
    }

    it('keeps both', async () => {
      const { contents, id } = await setUp(DAY)
      expect(await applyRestore(contents, 'keep-both')).toBe(1)
      expect((await getItem(id))?.title).toBe('My version')
      expect((await listItems('board')).map((b) => b.title)).toContain('Weather words (from backup)')
    })

    it('uses the newest, whichever side it is on', async () => {
      const mineNewer = await setUp(DAY)
      expect(await applyRestore(mineNewer.contents, 'use-newest')).toBe(0)
      expect((await getItem(mineNewer.id))?.title).toBe('My version')
      await Promise.all(db.tables.map((table) => table.clear()))
      const mineOlder = await setUp(-DAY)
      expect(await applyRestore(mineOlder.contents, 'use-newest')).toBe(1)
      expect((await getItem(mineOlder.id))?.title).toBe('Weather words')
    })

    it('keeps mine', async () => {
      const { contents, id } = await setUp(-DAY)
      expect(await applyRestore(contents, 'keep-mine')).toBe(0)
      expect((await getItem(id))?.title).toBe('My version')
    })
  })

  it('restores all of it or none of it', async () => {
    const contents = await sampleContents()
    const broken = { ...contents, items: [...contents.items, { ...contents.items[0]!, id: undefined as never }] }
    await expect(applyRestore(broken, 'keep-both')).rejects.toThrow()
    expect(await db.items.count()).toBe(0)
    expect(await db.assets.count()).toBe(0)
  })
})

describe('the backup reminder', () => {
  it('appears for new work, clears after a backup, and returns a week after later changes', async () => {
    expect(await readBackupStatus()).toMatchObject({ waiting: 0, due: false })
    const board = await newBoard()
    expect(await readBackupStatus()).toMatchObject({ waiting: 1, due: true })

    const takenAt = Date.now() + 1
    await markBackedUp({ file: new File([], 'x'), takenAt })
    expect(await readBackupStatus(takenAt + 30 * DAY)).toMatchObject({ waiting: 0, due: false })

    await db.items.update(board.id, { updatedAt: takenAt + DAY })
    expect(await readBackupStatus(takenAt + 2 * DAY)).toMatchObject({ waiting: 1, due: false })
    expect(await readBackupStatus(takenAt + 8 * DAY)).toMatchObject({ waiting: 1, due: true })
  })

})
