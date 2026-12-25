import type { ReactNode } from 'react'
import { attempt, showToast } from '../../app/toast.ts'
import type { Item } from '../../storage/types.ts'
import { putChange, type Change } from './dialogs.tsx'
import { fullDay } from './days.ts'
import type { OpenDialog } from './GraphEditor.tsx'
import { MarkIcon, type MarkName } from './marks.tsx'
import {
  SCORE_NAMES,
  byDate,
  editGraph,
  removeScore,
  saveScore,
  type Score,
  type ScoreList,
} from './records.ts'

interface SectionProps {
  item: Item<'graph'>
  onOpen: (dialog: OpenDialog) => void
}

/** Removes something straight away, with a chance to undo. */
async function remove(what: string, work: () => Promise<void>, undo: () => Promise<void>) {
  const done = await attempt(async () => {
    await work()
    return true
  }, `The ${what} couldn’t be deleted.`)
  if (done) {
    showToast(`Deleted the ${what}`, {
      label: 'Undo',
      run: () => void attempt(undo, `The ${what} couldn’t be put back.`),
    })
  }
}

export function ScoresSection({ item, onOpen }: SectionProps) {
  const entries = (['progressPoints', 'benchmarks'] as const)
    .flatMap((list) => item.data[list].map((score) => ({ list, score, date: score.date })))
  const newestFirst = byDate(entries).reverse()

  const removeEntry = (list: ScoreList, score: Score) =>
    remove(
      'score',
      () => editGraph(item.id, (data) => removeScore(data, score.id)),
      () => saveScore(item.id, list, score),
    )

  return (
    <Section title="Scores" action="Add a score" onAction={() => onOpen({ type: 'score' })}>
      {entries.length === 0 && <p className="mt-3 text-quiet">No scores yet.</p>}
      <ul className="mt-2">
        {newestFirst.map(({ list, score }) => (
          <Row
            key={score.id}
            mark={list}
            name={`${SCORE_NAMES[list]}, ${fullDay(score.date)}`}
            onEdit={() => onOpen({ type: 'score', existing: { list, score } })}
            onDelete={() => void removeEntry(list, score)}
          >
            <span className="font-graph text-xl font-bold">{score.score}</span>
            <span className="text-sm">
              {fullDay(score.date)}
              <span className="block text-quiet wrap-anywhere">
                {[SCORE_NAMES[list], score.label].filter(Boolean).join(', ')}
              </span>
            </span>
          </Row>
        ))}
      </ul>
    </Section>
  )
}

export function AimlineSection({ item, onOpen }: SectionProps) {
  const goal = item.data.goalLine
  const edit = () => onOpen({ type: 'aimline' })
  const set = (goalLine: typeof goal) => editGraph(item.id, (data) => ({ ...data, goalLine }))

  return (
    <Section title="Aimline" action={goal ? null : 'Set an aimline'} onAction={edit}>
      {!goal && <p className="mt-3 text-quiet">A line from the first score to the goal.</p>}
      {goal && (
        <ul className="mt-2">
          <Row
            mark="aimline"
            name="aimline"
            onEdit={edit}
            onDelete={() => void remove('aimline', () => set(null), () => set(goal))}
          >
            <span className="text-sm">
              From <strong>{goal.startScore}</strong> on {fullDay(goal.startDate)}
              <span className="block">
                to <strong>{goal.endScore}</strong> by {fullDay(goal.endDate)}
              </span>
              <span className="block text-quiet wrap-anywhere">{goal.label}</span>
            </span>
          </Row>
        </ul>
      )}
    </Section>
  )
}

export function ChangesSection({ item, onOpen }: SectionProps) {
  const drop = (id: string) =>
    editGraph(item.id, (data) => ({ ...data, phaseLines: data.phaseLines.filter((line) => line.id !== id) }))
  const removeChange = (change: Change) =>
    remove('change', () => drop(change.id), () => putChange(item.id, change))

  return (
    <Section title="Changes in teaching" action="Mark a change" onAction={() => onOpen({ type: 'change' })}>
      {item.data.phaseLines.length === 0 && (
        <p className="mt-3 text-quiet">Mark the day you tried something new, to see what happened next.</p>
      )}
      <ul className="mt-2">
        {byDate(item.data.phaseLines).map((change) => (
          <Row
            key={change.id}
            mark="change"
            name={`change on ${fullDay(change.date)}`}
            onEdit={() => onOpen({ type: 'change', existing: change })}
            onDelete={() => void removeChange(change)}
          >
            <span className="text-sm">
              {fullDay(change.date)}
              <span className="block text-quiet wrap-anywhere">{change.label}</span>
            </span>
          </Row>
        ))}
      </ul>
    </Section>
  )
}

interface FrameProps {
  title: string
  action: string | null
  onAction: () => void
  children: ReactNode
}

function Section({ title, action, onAction, children }: FrameProps) {
  return (
    <section>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        {action && (
          <button className="button button-small" onClick={onAction}>
            {action}
          </button>
        )}
      </div>
      {children}
    </section>
  )
}

interface RowProps {
  mark: MarkName
  /** Completes "Edit …" and "Delete …" for screen readers. */
  name: string
  onEdit: () => void
  onDelete: () => void
  children: ReactNode
}

function Row({ mark, name, onEdit, onDelete, children }: RowProps) {
  return (
    <li className="flex items-center gap-3 border-b border-line py-2">
      <MarkIcon mark={mark} />
      <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
      <button className="button button-small" onClick={onEdit} aria-label={`Edit ${name}`}>
        Edit
      </button>
      <button className="button button-small" onClick={onDelete} aria-label={`Delete ${name}`}>
        Delete
      </button>
    </li>
  )
}
