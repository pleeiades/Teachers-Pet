import { attempt } from '../../app/toast.ts'
import { MAX_TITLE, renameItem } from '../../storage/items.ts'
import { MAX_NAME } from '../../storage/students.ts'
import type { Item } from '../../storage/types.ts'
import { MAX_LABEL, SCORE_INPUT, SavedField, SkillSuggestions, needed, readScore } from './fields.tsx'
import type { GraphData } from './model.ts'
import { editGraph, nameStudent, renameMeasure } from './records.ts'

/** Everything about the graph other than its scores. Each field saves by itself. */
export function GraphDetails({ item, name }: { item: Item<'graph'>; name: string }) {
  const { id, data } = item
  const save = (work: () => Promise<void>) => void attempt(work, 'That change couldn’t be saved.')
  const set = (change: Partial<GraphData>) => save(() => editGraph(id, (latest) => ({ ...latest, ...change })))

  /** Empty means automatic. */
  const limit = (typed: string) => (typed === '' ? null : readScore(typed))
  const checkLimit = (typed: string, fits: (value: number) => boolean) => {
    if (typed === '') return null
    const value = readScore(typed)
    if (value === null) return `${SCORE_INPUT.title}.`
    return fits(value) ? null : 'The lowest number needs to be below the highest.'
  }

  return (
    <details className="mt-12 border-t border-line pt-4">
      <summary className="flex min-h-11 cursor-pointer items-center text-xl font-bold">Names and numbers on the graph</summary>
      <p className="mt-2 text-quiet">Changes save by themselves.</p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <SavedField
          label="Student"
          hint="Changes the name on all of this student’s graphs."
          value={name}
          maxLength={MAX_NAME}
          check={needed}
          onSave={(value) => save(() => nameStudent(item, value))}
        />
        <SavedField
          label="Group"
          hint="Graphs in the same group can be scored together."
          value={data.group}
          maxLength={MAX_LABEL}
          onSave={(group) => set({ group })}
        />
        <SavedField
          label="Skill or measure"
          value={data.measure}
          maxLength={MAX_LABEL}
          list="skills"
          check={needed}
          onSave={(measure) => save(() => renameMeasure(id, measure))}
        />
        <SavedField
          label="Title"
          value={item.title}
          maxLength={MAX_TITLE}
          check={needed}
          onSave={(title) => save(() => renameItem(id, title))}
        />
        <SavedField
          label="Label along the bottom"
          value={data.xAxisLabel}
          maxLength={MAX_LABEL}
          check={needed}
          onSave={(xAxisLabel) => set({ xAxisLabel })}
        />
        <SavedField
          label="Label up the side"
          value={data.yAxisLabel}
          maxLength={MAX_LABEL}
          check={needed}
          onSave={(yAxisLabel) => set({ yAxisLabel })}
        />
        <SavedField
          label="Lowest number up the side"
          value={String(data.yAxisMin ?? '')}
          inputMode="decimal"
          placeholder="Automatic"
          check={(typed) => checkLimit(typed, (low) => low < (data.yAxisMax ?? Infinity))}
          onSave={(typed) => set({ yAxisMin: limit(typed) })}
        />
        <SavedField
          label="Highest number up the side"
          value={String(data.yAxisMax ?? '')}
          inputMode="decimal"
          placeholder="Automatic"
          check={(typed) => checkLimit(typed, (high) => high > (data.yAxisMin ?? 0))}
          onSave={(typed) => set({ yAxisMax: limit(typed) })}
        />
      </div>
      <SkillSuggestions id="skills" />
    </details>
  )
}
