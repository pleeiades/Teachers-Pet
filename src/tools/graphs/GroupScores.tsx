import { useState, type KeyboardEvent } from 'react'
import { PageTitle } from '../../app/Page.tsx'
import { count } from '../../app/dates.ts'
import { attempt, showToast } from '../../app/toast.ts'
import { EARLIEST_DAY, LATEST_DAY, shortDay, today, weekday, type Day } from './days.ts'
import { ScoreKind } from './dialogs.tsx'
import { DayField, Field, SCORE_INPUT, readScore } from './fields.tsx'
import { FormDialog } from './FormDialog.tsx'
import {
  DayTakenError,
  byDate,
  moveScores,
  scoreOn,
  setScoreOn,
  useGraphs,
  type NamedGraph,
  type ScoreList,
} from './records.ts'
import { chooseSheet, chosenSheet, sheetsFrom, type Sheet } from './sheets.ts'

/** A mark sheet: everyone in a group, for one skill on one day. Each score saves as it's typed. */
export function GroupScores() {
  const graphs = useGraphs()
  const [key, setKey] = useState(chosenSheet)
  if (!graphs) return null
  const sheets = sheetsFrom(graphs)
  const sheet = sheets.find((option) => option.key === key) ?? sheets[0]

  return (
    <>
      <a href="#/graphs" className="link inline-flex min-h-11 items-center">
        All graphs
      </a>
      <PageTitle tab="Enter scores | Teacher’s Pet">Enter scores</PageTitle>
      {!sheet ? (
        <>
          <p className="mt-4">Make graphs for your students first. Then you can enter their scores here.</p>
          <a href="#/graphs/new" className="button button-main mt-6">
            New graphs
          </a>
        </>
      ) : (
        <ScoreSheet
          sheet={sheet}
          sheets={sheets}
          onChoose={(option) => {
            chooseSheet(option.graphs[0]!.item.data)
            setKey(option.key)
          }}
        />
      )}
    </>
  )
}

interface SheetProps {
  sheet: Sheet
  sheets: Sheet[]
  onChoose: (sheet: Sheet) => void
}

function ScoreSheet({ sheet, sheets, onChoose }: SheetProps) {
  const [date, setDate] = useState(today)
  const [list, setList] = useState<ScoreList>('progressPoints')
  const [moving, setMoving] = useState(false)
  const done = sheet.graphs.filter(({ item }) => scoreOn(item.data, list, date)).length

  return (
    <div className="mt-6 max-w-2xl">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="font-semibold sm:col-span-2">
          Group and skill
          <select
            className="field mt-1.5 font-normal"
            value={sheet.key}
            onChange={(event) => onChoose(sheets.find((option) => option.key === event.target.value)!)}
          >
            {sheets.map((option) => (
              <option key={option.key} value={option.key}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
        <SheetDate value={date} onChange={setDate} />
        <ScoreKind value={list} onChange={setList} />
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{date === today() ? `Today, ${weekday(date)}` : weekday(date)}</h2>
          <p role="status" className="text-quiet">
            {done} of {count(sheet.graphs.length, 'score')} saved
          </p>
        </div>
        {done > 0 && (
          <button className="button button-small" onClick={() => setMoving(true)}>
            Wrong date?
          </button>
        )}
      </div>
      <ul className="mt-3 border-t border-line">
        {sheet.graphs.map((graph) => (
          <ScoreRow key={`${graph.item.id} ${list} ${date}`} graph={graph} list={list} date={date} />
        ))}
      </ul>
      <p className="mt-4 text-sm text-quiet">
        Scores save as you type. Leave a student blank if they were away.
      </p>
      <a href="#/graphs" className="button button-main mt-5">
        Done
      </a>
      {moving && (
        <MoveScores
          sheet={sheet}
          list={list}
          from={date}
          onClose={() => setMoving(false)}
          onMoved={(to) => {
            setDate(to)
            setMoving(false)
          }}
        />
      )}
    </div>
  )
}

/** Passes on real days only. A half-typed or cleared date isn't one to save scores under. */
function SheetDate({ value, onChange }: { value: Day; onChange: (day: Day) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <Field
      label="Date"
      type="date"
      min={EARLIEST_DAY}
      max={LATEST_DAY}
      value={draft ?? value}
      onChange={(typed) => {
        setDraft(typed)
        if (typed >= EARLIEST_DAY && typed <= LATEST_DAY) onChange(typed)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

function ScoreRow({ graph: { item, name }, list, date }: { graph: NamedGraph; list: ScoreList; date: Day }) {
  // Holds what's typed until the teacher moves on, so "4." isn't tidied to "4" halfway through.
  const [draft, setDraft] = useState<string | null>(null)
  const saved = scoreOn(item.data, list, date)
  const previous = byDate(item.data[list]).findLast((score) => score.date < date)
  const wrong = draft !== null && draft.trim() !== '' && readScore(draft) === null

  const save = (value: number | null) =>
    void attempt(() => setScoreOn(item.id, list, date, value), `The score for ${name} couldn’t be saved.`)

  const type = (typed: string) => {
    setDraft(typed)
    const value = readScore(typed)
    if (value !== null) save(value)
  }

  const leave = () => {
    if (wrong) return
    // Only now, so clearing the box to retype a score doesn't delete it first.
    if (draft?.trim() === '' && saved) save(null)
    setDraft(null)
  }

  return (
    <li className="border-b border-line py-2">
      <label className="flex min-h-14 items-center gap-4">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold wrap-anywhere">{name}</span>
          <span className="block text-sm text-quiet wrap-anywhere">
            {item.title !== item.data.measure && `${item.title}. `}
            {previous ? `Last time ${previous.score}, ${shortDay(previous.date)}` : 'First score'}
          </span>
        </span>
        <span aria-hidden="true" className="w-14 text-right text-sm text-quiet">
          {saved && !wrong && draft !== '' && 'Saved'}
        </span>
        <input
          {...SCORE_INPUT}
          data-score
          className="field w-24! text-center font-graph text-xl font-bold aria-invalid:border-alert"
          enterKeyHint="next"
          aria-invalid={wrong}
          value={draft ?? String(saved?.score ?? '')}
          onChange={(event) => type(event.target.value)}
          onBlur={leave}
          onFocus={(event) => event.target.select()}
          onKeyDown={moveOnEnter}
        />
      </label>
      {wrong && (
        <p role="alert" className="pb-1 text-right text-sm font-semibold text-alert">
          Not saved. Type a number from 0 to 9999.
        </p>
      )}
    </li>
  )
}

/** Enter goes to the next student, as it would in a spreadsheet. */
function moveOnEnter(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== 'Enter') return
  event.preventDefault()
  const inputs = [...document.querySelectorAll<HTMLInputElement>('input[data-score]')]
  const next = inputs[inputs.indexOf(event.currentTarget) + 1]
  if (next) next.focus()
  else event.currentTarget.blur()
}

interface MoveProps {
  sheet: Sheet
  list: ScoreList
  from: Day
  onClose: () => void
  onMoved: (to: Day) => void
}

function MoveScores({ sheet, list, from, onClose, onMoved }: MoveProps) {
  const [to, setTo] = useState(from)

  const move = async () => {
    if (to === from) return onClose()
    const ids = sheet.graphs.map(({ item }) => item.id)
    const moved = await attempt(
      async () => {
        await moveScores(ids, list, from, to)
        return true
      },
      (error) =>
        error instanceof DayTakenError
          ? 'Nothing was moved, because some of these students already have a score on that day.'
          : 'The scores couldn’t be moved.',
    )
    if (!moved) return onClose()
    showToast(`Moved the scores to ${weekday(to)}.`)
    onMoved(to)
  }

  return (
    <FormDialog title="Move these scores" submitLabel="Move scores" onSubmit={move} onClose={onClose}>
      <p>
        Moves every score on this page from {weekday(from)} to the date you choose.
      </p>
      <DayField label="Correct date" value={to} onChange={setTo} />
    </FormDialog>
  )
}
