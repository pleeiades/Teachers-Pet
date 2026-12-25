import type { ComponentType } from 'react'
import type { Item } from '../storage/types.ts'
import { BoardEditor } from './boards/BoardEditor.tsx'
import { BoardPreview } from './boards/BoardPreview.tsx'
import { TapView } from './boards/TapView.tsx'
import { createBoard } from './boards/grid.ts'
import { GraphEditor } from './graphs/GraphEditor.tsx'
import { GraphPreview } from './graphs/GraphPreview.tsx'
import { GraphsPage } from './graphs/GraphsPage.tsx'
import { GroupScores } from './graphs/GroupScores.tsx'
import { NewGraphs } from './graphs/NewGraphs.tsx'
import type { Kind } from './models.ts'
import { createStory } from './stories/create.ts'
import { StoryEditor } from './stories/StoryEditor.tsx'
import { StoryPreview } from './stories/StoryPreview.tsx'
import { createTopic } from './topics/create.ts'
import { TopicEditor } from './topics/TopicEditor.tsx'
import { TopicPreview } from './topics/TopicPreview.tsx'
import { createWorksheet } from './worksheets/create.ts'
import { WorksheetEditor } from './worksheets/WorksheetEditor.tsx'
import { WorksheetPreview } from './worksheets/WorksheetPreview.tsx'

export interface Tool<K extends Kind = Kind> {
  kind: K
  path: string
  /** On the tray and as the page title. */
  name: string
  /** In the bottom bar on phones, where space is tight. */
  shortName: string
  /** One of them, as in "New board". */
  noun: string
  description: string
  colour: string
  /** A small picture of the work. Purely visual, since the title is always shown beside it. */
  Preview: ComponentType<{ item: Item<K>; onHomePage?: boolean }>
  /** Left out until the tool is built. */
  Editor?: ComponentType<{ item: Item<K> }>
  /** What a student sees, full screen. Left out where students don't use the tool on a device. */
  StudentView?: ComponentType<{ item: Item<K> }>
  /** Makes a new piece of work and returns its ID, or null if the teacher backs out. */
  create?: () => Promise<string | null>
  /** Replaces the usual list of work, for a tool that needs its own. */
  Page?: ComponentType
  /** Extra screens, by the last part of their address, such as #/graphs/scores. */
  screens?: Record<string, ComponentType>
}

const define = <K extends Kind>(tool: Tool<K>) => tool as unknown as Tool

export const TOOLS: readonly Tool[] = [
  define({
    kind: 'topic',
    path: 'topics',
    name: 'Topic builder',
    shortName: 'Topics',
    noun: 'topic',
    description: 'Type the week’s words once. Get a talking board, flash cards, a word wall and worksheets.',
    colour: 'var(--color-gumleaf)',
    Preview: TopicPreview,
    Editor: TopicEditor,
    create: createTopic,
  }),
  define({
    kind: 'board',
    path: 'boards',
    name: 'ALD boards',
    shortName: 'Boards',
    noun: 'board',
    description: 'Picture boards to print, or to tap and hear.',
    colour: 'var(--color-kingfisher)',
    Preview: BoardPreview,
    Editor: BoardEditor,
    StudentView: TapView,
    create: createBoard,
  }),
  define({
    kind: 'worksheet',
    path: 'worksheets',
    name: 'Fill-in worksheets',
    shortName: 'Fill-in',
    noun: 'worksheet',
    description: 'Open a PDF or photo, then place numbers, letters, words or ticks on it without a pencil.',
    colour: 'var(--color-tangerine)',
    Preview: WorksheetPreview,
    Editor: WorksheetEditor,
    create: createWorksheet,
  }),
  define({
    kind: 'graph',
    path: 'graphs',
    name: 'Progress graphs',
    shortName: 'Graphs',
    noun: 'graph',
    description: 'Reading scores over time, with goals and changes in teaching.',
    colour: 'var(--color-plum)',
    Preview: GraphPreview,
    Editor: GraphEditor,
    Page: GraphsPage,
    screens: { new: NewGraphs, scores: GroupScores },
  }),
  define({
    kind: 'story',
    path: 'stories',
    name: 'Social Stories',
    shortName: 'Stories',
    noun: 'story',
    description: 'Short picture stories that prepare a student for what happens next.',
    colour: 'var(--color-sunshine)',
    Preview: StoryPreview,
    Editor: StoryEditor,
    create: createStory,
  }),
]

export function toolFor(kind: Kind): Tool {
  return TOOLS.find((tool) => tool.kind === kind)!
}
