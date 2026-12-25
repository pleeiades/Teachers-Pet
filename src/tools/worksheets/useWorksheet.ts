import { useReducer } from 'react'
import { attempt } from '../../app/toast.ts'
import { changeItem } from '../../storage/items.ts'
import type { Item } from '../../storage/types.ts'
import { applyEdit, remember, reverse, type Edit } from './edits.ts'
import type { Mark, WorksheetData } from './model.ts'

interface State {
  saved: WorksheetData
  marks: Mark[]
  /** Edits on the screen that aren't in the database yet. */
  saving: number
  done: Edit[]
  undone: Edit[]
}

type Action =
  | { type: 'new' | 'undo' | 'redo'; edit: Edit }
  | { type: 'settled'; ok: boolean }
  | { type: 'loaded'; saved: WorksheetData }
  | { type: 'forget' }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'new':
      return { ...shown(state, action.edit), done: remember(state.done, action.edit), undone: [] }
    case 'undo':
      return {
        ...shown(state, reverse(action.edit)),
        done: state.done.slice(0, -1),
        undone: [...state.undone, action.edit],
      }
    case 'redo':
      return {
        ...shown(state, action.edit),
        // Without its key, so a later edit can't join one that was brought back.
        done: [...state.done, { ...action.edit, key: undefined }],
        undone: state.undone.slice(0, -1),
      }
    case 'settled':
      return action.ok
        ? { ...state, saving: state.saving - 1 }
        : { ...state, saving: state.saving - 1, marks: state.saved.marks, done: [], undone: [] }
    case 'loaded':
      return { ...state, saved: action.saved, marks: state.saving ? state.marks : action.saved.marks }
    case 'forget':
      return { ...state, done: [], undone: [] }
  }
}

const shown = (state: State, edit: Edit): State => ({
  ...state,
  marks: applyEdit(state.marks, edit),
  saving: state.saving + 1,
})

/** Shows each edit at once, saves it straight after, and keeps an undo list until the page closes. */
export function useWorksheet(item: Item<'worksheet'>) {
  const [state, dispatch] = useReducer(reduce, {
    saved: item.data,
    marks: item.data.marks,
    saving: 0,
    done: [],
    undone: [],
  })
  if (state.saved !== item.data) dispatch({ type: 'loaded', saved: item.data })

  const save = async (edit: Edit) => {
    const ok = await attempt(async () => {
      await changeItem(item.id, 'worksheet', (data) => ({ ...data, marks: applyEdit(data.marks, edit) }))
      return true
    }, 'That change couldn’t be saved.')
    dispatch({ type: 'settled', ok: ok ?? false })
  }

  const last = state.done.at(-1)
  const next = state.undone.at(-1)
  return {
    marks: state.marks,
    commit: (edit: Edit) => {
      dispatch({ type: 'new', edit })
      void save(edit)
    },
    undo: last && (() => {
      dispatch({ type: 'undo', edit: last })
      void save(reverse(last))
    }),
    redo: next && (() => {
      dispatch({ type: 'redo', edit: next })
      void save(next)
    }),
    /** For changes that would make the undo list wrong, such as turning a page. */
    forgetEdits: () => dispatch({ type: 'forget' }),
  }
}
