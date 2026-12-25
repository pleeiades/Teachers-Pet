/**
 * Small checkers for data that comes from outside the app, such as a backup file.
 * Each one returns the value with its type, or throws. Fields nobody declared are refused.
 */
export type Check<T> = (value: unknown, path: string) => T
export type Infer<C> = C extends Check<infer T> ? T : never

export class CheckError extends Error {
  constructor(path: string, problem: string) {
    super(`${path || 'value'}: ${problem}`)
    this.name = 'CheckError'
  }
}

export const text =
  (max: number): Check<string> =>
  (value, path) => {
    if (typeof value !== 'string') throw new CheckError(path, 'is not text')
    if (value.length > max) throw new CheckError(path, `is longer than ${max} characters`)
    return value
  }

export const matching =
  (pattern: RegExp): Check<string> =>
  (value, path) => {
    if (typeof value !== 'string' || !pattern.test(value)) throw new CheckError(path, 'has the wrong form')
    return value
  }

export const number =
  (min: number, max: number): Check<number> =>
  (value, path) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new CheckError(path, 'is not a number')
    if (value < min || value > max) throw new CheckError(path, `is not between ${min} and ${max}`)
    return value
  }

export const whole =
  (min: number, max: number): Check<number> =>
  (value, path) => {
    if (!Number.isInteger(value)) throw new CheckError(path, 'is not a whole number')
    return number(min, max)(value, path)
  }

export const oneOf =
  <const T extends string>(options: readonly T[]): Check<T> =>
  (value, path) => {
    if (!options.includes(value as T)) throw new CheckError(path, 'is not one of the allowed values')
    return value as T
  }

export const nullable =
  <T>(check: Check<T>): Check<T | null> =>
  (value, path) =>
    value === null ? null : check(value, path)

/** For a field added after work was first saved. */
export const optional =
  <T>(check: Check<T>): Check<T | undefined> =>
  (value, path) =>
    value === undefined ? undefined : check(value, path)

export const list =
  <T>(check: Check<T>, max: number): Check<T[]> =>
  (value, path) => {
    if (!Array.isArray(value)) throw new CheckError(path, 'is not a list')
    if (value.length > max) throw new CheckError(path, `has more than ${max} entries`)
    return value.map((entry, i) => check(entry, `${path}[${i}]`))
  }

type OptionalKeys<S> = { [K in keyof S]: undefined extends Infer<S[K]> ? K : never }[keyof S]
type RecordOf<S> = { [K in Exclude<keyof S, OptionalKeys<S>>]: Infer<S[K]> } & {
  [K in OptionalKeys<S>]?: Infer<S[K]>
}

export const record =
  <S extends Record<string, Check<unknown>>>(shape: S): Check<RecordOf<S>> =>
  (value, path) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new CheckError(path, 'is not a record')
    }
    const source = value as Record<string, unknown>
    for (const key of Object.keys(source)) {
      if (!Object.hasOwn(shape, key)) throw new CheckError(`${path}.${key}`, 'is not expected')
    }
    const result: Record<string, unknown> = {}
    for (const [key, check] of Object.entries(shape)) {
      result[key] = check(source[key], `${path}.${key}`)
    }
    return result as RecordOf<S>
  }

export const uuid = matching(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
/** An asset's ID is the SHA-256 of its contents. */
export const assetId = matching(/^[0-9a-f]{64}$/)
/** Milliseconds since 1970, up to the year 2100. */
export const timestamp = whole(0, 4_102_444_800_000)
/** A real day, written YYYY-MM-DD. */
export const isoDate: Check<string> = (value, path) => {
  const day = matching(/^\d{4}-\d{2}-\d{2}$/)(value, path)
  const time = Date.parse(day)
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day) {
    throw new CheckError(path, 'is not a real date')
  }
  return day
}
