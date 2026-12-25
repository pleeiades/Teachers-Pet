import { useState } from 'react'
import { changeItem, renameItem } from '../../storage/items.ts'
import type { Item } from '../../storage/types.ts'
import { ImportError } from './importError.ts'
import { importFiles, titleFrom } from './importFiles.ts'
import { MAX_PAGES } from './model.ts'

export const ACCEPT = 'application/pdf,.pdf,image/png,image/jpeg,image/webp'

/** Adds files to the end of a worksheet, with progress and any problem in words to show. */
export function useImport(item: Item<'worksheet'>) {
  const [progress, setProgress] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  /** Returns true if pages were added. */
  const add = async (files: File[]): Promise<boolean> => {
    if (files.length === 0 || progress) return false
    const count = item.data.pages.length
    setProblem(null)
    setProgress('Opening your file.')
    try {
      const pages = await importFiles(files, MAX_PAGES - count, setProgress)
      if (count === 0) await renameItem(item.id, titleFrom(files[0]!.name))
      await changeItem(item.id, 'worksheet', (data) => ({ ...data, pages: [...data.pages, ...pages] }))
      return true
    } catch (error) {
      console.warn(error)
      setProblem(error instanceof ImportError ? error.message : 'The pages couldn’t be saved. This device may be out of storage space.')
      return false
    } finally {
      setProgress(null)
    }
  }
  return { add, progress, problem, clearProblem: () => setProblem(null) }
}
