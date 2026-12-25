import { db } from './db.ts'
import type { Student } from './types.ts'

export const MAX_NAME = 200

export const tidyName = (name: string) => name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME)
export const sameName = (a: string, b: string) => tidyName(a).toLowerCase() === tidyName(b).toLowerCase()

/** Finds a student by name, or adds them. Call it in a transaction that includes `students`. */
export async function findOrAddStudent(name: string): Promise<Student> {
  const existing = await db.students.filter((student) => sameName(student.name, name)).first()
  if (existing) return existing
  const now = Date.now()
  const student = { id: crypto.randomUUID(), name: tidyName(name), createdAt: now, updatedAt: now }
  await db.students.add(student)
  return student
}

/** Changes the name on all of this student's work. */
export async function renameStudent(id: string, name: string): Promise<void> {
  const tidy = tidyName(name)
  if (tidy) await db.students.update(id, { name: tidy, updatedAt: Date.now() })
}
