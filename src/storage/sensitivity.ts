import type { Kind } from '../tools/models.ts'
import type { Item } from './types.ts'

/**
 * Student records are SENSITIVE under the Queensland Government's information
 * security classification framework. They must stay on the device: any future
 * sync must refuse them, along with the whole `students` table.
 *
 * Every kind has to be listed, so a new tool can't skip the question.
 */
const HOLDS_STUDENT_RECORDS: Record<Kind, boolean> = {
  board: false,
  worksheet: false,
  graph: true,
  // Can name or show a child, and having one often implies a disability.
  story: true,
  topic: false,
}

/** Anything linked to a student counts, whichever tool made it. */
export function isStudentRecord(item: Pick<Item, 'kind' | 'studentId'>): boolean {
  return HOLDS_STUDENT_RECORDS[item.kind] || item.studentId !== null
}
