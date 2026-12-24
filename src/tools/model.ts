import type { Check } from '../storage/check.ts'

/** What a tool saves, and how to check it. No React or browser code belongs in a model. */
export interface Model<T> {
  /** Refuses anything that isn't valid saved work for this tool. */
  check: Check<T>
  /** Every picture and sound the work uses. Leaving one out lets it be cleaned up. */
  assetIds: (data: T) => (string | null)[]
}
