import { useState } from 'react'
import { PageTitle } from '../../app/Page.tsx'
import { count } from '../../app/dates.ts'
import { attempt, showToast } from '../../app/toast.ts'
import { deleteItem, duplicateItem } from '../../storage/items.ts'
import { shortDay } from './days.ts'
import { Field, MAX_LABEL } from './fields.tsx'
import { FormDialog } from './FormDialog.tsx'
import { GraphPreview } from './GraphPreview.tsx'
import { groupNames, latestScore, renameGroup, useGraphs, type NamedGraph } from './records.ts'
import { chooseSheet } from './sheets.ts'

export function GraphsPage() {
  const graphs = useGraphs()
  const groups = groupNames(graphs ?? [])
  const onlyUngrouped = groups.length === 1 && groups[0] === ''

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <PageTitle tab="Progress graphs | Teacher’s Pet">Progress graphs</PageTitle>
          <p className="mt-2 max-w-prose text-quiet">Reading scores over time, with goals and changes in teaching.</p>
        </div>
        <a href="#/graphs/new" className="button button-main">
          New graphs
        </a>
      </div>
      <div className="mt-6 h-2 rounded-sm bg-plum" />

      {graphs?.length === 0 && (
        <p className="mt-6 max-w-prose">
          Nothing here yet. Press “New graphs” to set one up for a student, or for a whole group at once.
        </p>
      )}
      {groups.map((group) => (
        <Group
          key={group}
          group={group}
          heading={group || (onlyUngrouped ? 'All graphs' : 'Not in a group')}
          graphs={graphs!.filter(({ item }) => item.data.group === group)}
        />
      ))}
    </>
  )
}

function Group({ group, heading, graphs }: { group: string; heading: string; graphs: NamedGraph[] }) {
  const [renaming, setRenaming] = useState(false)
  return (
    <section className="mt-8" aria-label={heading}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold wrap-anywhere">
          {heading} <span className="text-base font-normal text-quiet">{count(graphs.length, 'graph')}</span>
        </h2>
        <div className="flex gap-2">
          {group && (
            <button className="button button-small" onClick={() => setRenaming(true)}>
              Rename group
            </button>
          )}
          <a href="#/graphs/scores" className="button" onClick={() => chooseSheet(graphs[0]!.item.data)}>
            Enter scores
          </a>
        </div>
      </div>
      <ul className="mt-2 border-t border-line">
        {graphs.map((graph) => (
          <GraphRow key={graph.item.id} graph={graph} />
        ))}
      </ul>
      {renaming && (
        <RenameGroup group={group} ids={graphs.map(({ item }) => item.id)} onClose={() => setRenaming(false)} />
      )}
    </section>
  )
}

function GraphRow({ graph: { item, name } }: { graph: NamedGraph }) {
  const latest = latestScore(item.data)
  const subject = `${name}, ${item.title}`

  const remove = async () => {
    const undo = await attempt(() => deleteItem(item.id), 'The graph couldn’t be deleted.')
    if (undo) {
      showToast('Deleted the graph', {
        label: 'Undo',
        run: () => void attempt(undo, 'The graph couldn’t be put back.'),
      })
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line py-3">
      <div aria-hidden="true" className="h-12 w-16 shrink-0 overflow-hidden rounded-sm border border-line bg-paper">
        <GraphPreview item={item} />
      </div>
      <div className="min-w-0 flex-1 basis-44">
        <a
          href={`#/graphs/${item.id}`}
          className="block py-1 text-lg font-semibold wrap-anywhere underline-offset-4 hover:underline"
        >
          {name}
        </a>
        <p className="text-sm text-quiet wrap-anywhere">
          {item.title}. {latest ? `Latest ${latest.score}, ${shortDay(latest.date)}` : 'No scores yet'}
        </p>
      </div>
      <div className="flex w-full gap-2 sm:w-auto" role="group" aria-label={`Actions for ${subject}`}>
        <button
          className="button button-small flex-1"
          onClick={() => void attempt(() => duplicateItem(item.id), 'The graph couldn’t be copied.')}
        >
          Copy
        </button>
        <button className="button button-small flex-1" onClick={remove}>
          Delete
        </button>
      </div>
    </li>
  )
}

function RenameGroup({ group, ids, onClose }: { group: string; ids: string[]; onClose: () => void }) {
  const [name, setName] = useState(group)
  const save = async () => {
    await attempt(() => renameGroup(ids, name.trim()), 'The group couldn’t be renamed.')
    onClose()
  }
  return (
    <FormDialog title="Rename group" submitLabel="Save name" onSubmit={save} onClose={onClose}>
      <Field label="Group name" required pattern=".*\S.*" autoFocus maxLength={MAX_LABEL} value={name} onChange={setName} />
    </FormDialog>
  )
}
