import { useId, useState, type SubmitEvent } from 'react'
import { PageTitle } from '../../app/Page.tsx'
import { count } from '../../app/dates.ts'
import { attempt, showToast } from '../../app/toast.ts'
import { MAX_NAME, sameName, tidyName } from '../../storage/students.ts'
import { Field, MAX_LABEL, SkillSuggestions } from './fields.tsx'
import { createGraphs, groupNames, useGraphs, type NamedGraph } from './records.ts'

const MAX_AT_ONCE = 100

/** One name on each line, ready to paste from a class list. */
export function readNames(typed: string): string[] {
  return typed.split(/\r?\n/).map(tidyName).filter(Boolean)
}

export const repeatedName = (names: string[]) =>
  names.find((name, i) => names.findIndex((other) => sameName(name, other)) !== i)

export function NewGraphs() {
  const graphs = useGraphs() ?? []
  const [typed, setTyped] = useState('')
  const [measure, setMeasure] = useState('')
  const [group, setGroup] = useState('')
  const [busy, setBusy] = useState(false)
  const namesId = useId()

  const names = readNames(typed)
  const groups = groupNames(graphs).filter(Boolean)
  const repeated = repeatedName(names)
  const known = names.filter((name) => graphs.some((graph) => graph.item.studentId && sameName(graph.name, name)))
  const problem = repeated
    ? `${repeated} is listed twice. Add an initial to tell them apart, or remove one.`
    : names.length > MAX_AT_ONCE
      ? `That’s ${names.length} names. Add up to ${MAX_AT_ONCE} at a time.`
      : null

  const submit = async (event: SubmitEvent) => {
    event.preventDefault()
    if (problem || names.length === 0 || !measure.trim() || busy) return
    setBusy(true)
    const wanted = tidyName(group)
    const details = {
      names,
      measure: measure.trim(),
      // "purple group" joins the "Purple group" that's already there.
      group: groups.find((existing) => sameName(existing, wanted)) ?? wanted,
    }
    const ids = await attempt(() => createGraphs(details), 'The graphs couldn’t be saved.')
    setBusy(false)
    if (!ids) return
    if (ids.length > 1) showToast(`Made ${count(ids.length, 'graph')}.`)
    location.assign(ids.length === 1 ? `#/graphs/${ids[0]}` : '#/graphs')
  }

  return (
    <>
      <a href="#/graphs" className="link inline-flex min-h-11 items-center">
        All graphs
      </a>
      <PageTitle tab="New graphs | Teacher’s Pet">New graphs</PageTitle>
      <form onSubmit={submit} className="mt-6 grid max-w-xl gap-6">
        <div>
          <label htmlFor={namesId} className="block font-semibold">
            Students
          </label>
          <p id={`${namesId}-hint`} className="text-sm text-quiet">
            One name on each line. A first name and initial is enough. Each student gets their own graph.
          </p>
          <textarea
            id={namesId}
            aria-describedby={`${namesId}-hint`}
            className="field mt-1.5 block"
            rows={Math.max(4, Math.min(names.length + 1, 12))}
            maxLength={MAX_AT_ONCE * MAX_NAME}
            required
            spellCheck={false}
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
          {problem && (
            <p role="alert" className="mt-1 font-semibold text-alert">
              {problem}
            </p>
          )}
          {!problem && known.length > 0 && (
            <p className="mt-1 text-sm">
              Already on this device: {known.join(', ')}. New graphs will belong to the same{' '}
              {known.length === 1 ? 'student' : 'students'}.
            </p>
          )}
          <CopyNames groups={groups} graphs={graphs} onChoose={setTyped} />
        </div>
        <Field
          label="Skill or measure"
          hint="Pick a suggestion or type your own."
          required
          pattern=".*\S.*"
          maxLength={MAX_LABEL}
          list="skills"
          autoComplete="off"
          value={measure}
          onChange={setMeasure}
        />
        <SkillSuggestions id="skills" />
        <Field
          label="Group (optional)"
          hint="Lets you enter everyone’s scores on one page. Such as: Purple group."
          maxLength={MAX_LABEL}
          list="groups"
          autoComplete="off"
          value={group}
          onChange={setGroup}
        />
        <datalist id="groups">
          {groups.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <button className="button button-main justify-self-start" disabled={busy}>
          {names.length > 1 ? `Make ${names.length} graphs` : 'Make graph'}
        </button>
      </form>
    </>
  )
}

interface CopyNamesProps {
  groups: string[]
  graphs: NamedGraph[]
  onChoose: (names: string) => void
}

/** For starting a second skill with a group that already has graphs. */
function CopyNames({ groups, graphs, onChoose }: CopyNamesProps) {
  if (groups.length === 0) return null
  const namesIn = (group: string) => [
    ...new Set(graphs.filter(({ item }) => item.studentId && item.data.group === group).map(({ name }) => name)),
  ]
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-sm">Use the names from:</span>
      {groups.map((group) => (
        <button
          key={group}
          type="button"
          className="button button-small"
          onClick={() => onChoose(namesIn(group).join('\n'))}
        >
          {group}
        </button>
      ))}
    </div>
  )
}
