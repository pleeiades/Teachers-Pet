import { useState } from 'react'
import { attempt } from '../../app/toast.ts'
import { today } from './days.ts'
import { DayField, Field, MAX_LABEL, SCORE_INPUT, readScore } from './fields.tsx'
import { FormDialog } from './FormDialog.tsx'
import { MarkIcon } from './marks.tsx'
import type { GraphData } from './model.ts'
import { SCORE_NAMES, byDate, editGraph, saveScore, type Score, type ScoreList } from './records.ts'

interface DialogProps<T> {
  graphId: string
  /** What is being changed, or nothing to add a new one. */
  existing?: T
  onClose: () => void
}

export function ScoreDialog({ graphId, existing, onClose }: DialogProps<{ list: ScoreList; score: Score }>) {
  const [list, setList] = useState<ScoreList>(existing?.list ?? 'progressPoints')
  const [date, setDate] = useState(existing?.score.date ?? today())
  const [typed, setTyped] = useState(existing ? String(existing.score.score) : '')
  const [label, setLabel] = useState(existing?.score.label ?? '')

  const save = async () => {
    const score = readScore(typed)
    if (score === null) return
    const id = existing?.score.id ?? crypto.randomUUID()
    const entry = { id, date, score, label: label.trim() }
    const saved = await attempt(async () => {
      await saveScore(graphId, list, entry)
      return true
    }, 'The score couldn’t be saved.')
    if (saved) onClose()
  }

  return (
    <FormDialog
      title={existing ? 'Change score' : 'Add a score'}
      submitLabel={existing ? 'Save score' : 'Add score'}
      onSubmit={save}
      onClose={onClose}
    >
      <ScoreKind value={list} onChange={setList} />
      <div className="grid grid-cols-2 gap-4">
        <Field label="Score" required autoFocus {...SCORE_INPUT} value={typed} onChange={setTyped} />
        <DayField label="Date" value={date} onChange={setDate} />
      </div>
      <Field
        label="Label (optional)"
        hint="Shown beside the mark, such as Term 2."
        maxLength={MAX_LABEL}
        value={label}
        onChange={setLabel}
      />
    </FormDialog>
  )
}

export function ScoreKind({ value, onChange }: { value: ScoreList; onChange: (list: ScoreList) => void }) {
  return (
    <fieldset>
      <legend className="font-semibold">Kind of score</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {(['progressPoints', 'benchmarks'] as const).map((list) => (
          <label
            key={list}
            className="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border-2 border-line px-2 py-1 leading-tight has-checked:border-ink has-checked:font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-3"
          >
            <input
              type="radio"
              name="kind"
              className="size-5 shrink-0 accent-ink"
              checked={value === list}
              onChange={() => onChange(list)}
            />
            <span className="-mx-1.5">
              <MarkIcon mark={list} />
            </span>
            {SCORE_NAMES[list]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

type Goal = NonNullable<GraphData['goalLine']>

export function AimlineDialog({ graphId, data, onClose }: { graphId: string; data: GraphData; onClose: () => void }) {
  const goal = data.goalLine
  // A new aimline usually starts from the first score.
  const first = byDate([...data.benchmarks, ...data.progressPoints])[0]
  const [startDate, setStartDate] = useState(goal?.startDate ?? first?.date ?? today())
  const [startScore, setStartScore] = useState(String(goal?.startScore ?? first?.score ?? ''))
  const [endDate, setEndDate] = useState(goal?.endDate ?? '')
  const [endScore, setEndScore] = useState(String(goal?.endScore ?? ''))
  const [label, setLabel] = useState(goal?.label ?? 'Goal')
  const backwards = endDate !== '' && endDate <= startDate

  const save = async () => {
    const [from, to] = [readScore(startScore), readScore(endScore)]
    if (from === null || to === null || backwards) return
    const goalLine: Goal = { startDate, startScore: from, endDate, endScore: to, label: label.trim() }
    const saved = await attempt(async () => {
      await editGraph(graphId, (latest) => ({ ...latest, goalLine }))
      return true
    }, 'The aimline couldn’t be saved.')
    if (saved) onClose()
  }

  return (
    <FormDialog title={goal ? 'Change aimline' : 'Set an aimline'} submitLabel="Save aimline" onSubmit={save} onClose={onClose}>
      <p>A line from where the student started to the score you’re aiming for.</p>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Start score" required autoFocus {...SCORE_INPUT} value={startScore} onChange={setStartScore} />
        <DayField label="Start date" value={startDate} onChange={setStartDate} />
        <Field label="Goal score" required {...SCORE_INPUT} value={endScore} onChange={setEndScore} />
        <DayField label="Goal date" value={endDate} onChange={setEndDate} />
      </div>
      {backwards && (
        <p role="alert" className="font-semibold text-alert">
          The goal date needs to be after the start date.
        </p>
      )}
      <Field label="Label (optional)" maxLength={MAX_LABEL} value={label} onChange={setLabel} />
    </FormDialog>
  )
}

export type Change = GraphData['phaseLines'][number]

export function ChangeDialog({ graphId, existing, onClose }: DialogProps<Change>) {
  const [date, setDate] = useState(existing?.date ?? today())
  const [label, setLabel] = useState(existing?.label ?? '')

  const save = async () => {
    const entry: Change = { id: existing?.id ?? crypto.randomUUID(), date, label: label.trim() }
    const saved = await attempt(async () => {
      await putChange(graphId, entry)
      return true
    }, 'The change couldn’t be saved.')
    if (saved) onClose()
  }

  return (
    <FormDialog
      title={existing ? 'Edit change in teaching' : 'Mark a change in teaching'}
      submitLabel={existing ? 'Save' : 'Add to graph'}
      onSubmit={save}
      onClose={onClose}
    >
      <p>Draws a line on the graph, so you can compare scores before and after.</p>
      <Field
        label="What changed? (optional)"
        hint="Such as: Small group started."
        autoFocus
        maxLength={MAX_LABEL}
        value={label}
        onChange={setLabel}
      />
      <DayField label="Date" value={date} onChange={setDate} />
    </FormDialog>
  )
}

/** Adds it, or replaces the one with the same ID. */
export function putChange(graphId: string, change: Change): Promise<void> {
  return editGraph(graphId, (data) => ({
    ...data,
    phaseLines: [...data.phaseLines.filter((line) => line.id !== change.id), change],
  }))
}
