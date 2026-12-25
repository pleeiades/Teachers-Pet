import type { Mark, WorksheetPage } from './model.ts'

/** One change to the symbols: some before, and what replaced them. Swap the two to undo it. */
export interface Edit {
  before: Mark[]
  after: Mark[]
  /** Edits in a row with the same key undo as one, such as a run of arrow presses. */
  key?: string
}

export const reverse = ({ before, after }: Edit): Edit => ({ before: after, after: before })

/** Applying an edit twice does nothing more, and it never touches symbols it doesn't name. */
export function applyEdit(marks: Mark[], { before, after }: Edit): Mark[] {
  const replacements = new Map(after.map((mark) => [mark.id, mark]))
  const removed = new Set(before.map((mark) => mark.id).filter((id) => !replacements.has(id)))
  const present = new Set(marks.map((mark) => mark.id))
  return [
    ...marks.filter((mark) => !removed.has(mark.id)).map((mark) => replacements.get(mark.id) ?? mark),
    ...after.filter((mark) => !present.has(mark.id)),
  ]
}

/** Adds an edit to the undo list, joining it to the last one if they belong together. */
export function remember(done: Edit[], edit: Edit): Edit[] {
  const last = done.at(-1)
  if (last?.key && last.key === edit.key) return [...done.slice(0, -1), { ...edit, before: last.before }]
  return [...done, edit]
}

/** Where a symbol ends up when its page is turned a quarter to the right. It stays upright. */
export function turnMark(mark: Mark, page: WorksheetPage): Mark {
  const size = Math.min(0.5, Math.max(0.01, (mark.size * page.width) / page.height))
  return { ...mark, x: 1 - mark.y, y: mark.x, size }
}
