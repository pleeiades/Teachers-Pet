import type { Kind } from '../tools/models.ts'
import type { Item } from './types.ts'

/**
 * Student records are SENSITIVE under the Queensland Government's information
 * security classification framework. They must stay on the device: any future
 * sync must refuse them, along with the whole `students` table.
 *
 * Every kind has to be listed, so a new tool can't skip the question.
 */
const HOLDS_STUDENT_RECORDS: Record<Kind, boolean | 'once filled in'> = {
  board: false,
  // A blank worksheet is teaching material. Answers are a student's work, and letters can spell a name.
  worksheet: 'once filled in',
  graph: true,
  // Can name or show a child, and having one often implies a disability.
  story: true,
  topic: false,
}

/** Anything linked to a student counts, whichever tool made it. */
export function isStudentRecord(item: Pick<Item, 'kind' | 'studentId'> & Partial<Pick<Item, 'data'>>): boolean {
  if (item.studentId !== null) return true
  const holds = HOLDS_STUDENT_RECORDS[item.kind]
  if (holds !== 'once filled in') return holds
  // Without its contents there's no telling, so it counts.
  return !item.data || !('marks' in item.data) || item.data.marks.length > 0
}
