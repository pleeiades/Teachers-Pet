import { useState, type SubmitEvent } from 'react'
import { count, describeDay } from '../app/dates.ts'
import { attempt } from '../app/toast.ts'
import type { BackupContents } from './contents.ts'
import { BackupError, checkHeader } from './format.ts'
import { applyRestore, openBackup, planRestore, type ClashChoice, type RestorePlan } from './restore.ts'

type Step =
  | { name: 'choose-file' }
  | { name: 'enter-words'; file: File }
  | { name: 'confirm'; contents: BackupContents; plan: RestorePlan }
  | { name: 'done'; written: number }

export function RestoreBackup() {
  const [step, setStep] = useState<Step>({ name: 'choose-file' })
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const go = (next: Step) => {
    setProblem(null)
    setStep(next)
  }

  const run = async (work: () => Promise<void>) => {
    setProblem(null)
    setBusy(true)
    try {
      await work()
    } catch (error) {
      setProblem(explain(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="restore-title" className="rounded-lg bg-paper p-5 md:p-7">
      <h2 id="restore-title" className="text-xl font-bold">
        Restore from a backup
      </h2>

      {step.name === 'choose-file' && (
        <ChooseFile
          onFile={(file) =>
            void run(async () => {
              await checkHeader(file)
              go({ name: 'enter-words', file })
            })
          }
        />
      )}
      {step.name === 'enter-words' && (
        <EnterWords
          fileName={step.file.name}
          busy={busy}
          onCancel={() => go({ name: 'choose-file' })}
          onWords={(words) =>
            void run(async () => {
              const contents = await openBackup(step.file, words)
              go({ name: 'confirm', contents, plan: await planRestore(contents) })
            })
          }
        />
      )}
      {step.name === 'confirm' && (
        <Confirm
          createdAt={step.contents.createdAt}
          plan={step.plan}
          onCancel={() => go({ name: 'choose-file' })}
          onConfirm={async (choice) => {
            const written = await attempt(
              () => applyRestore(step.contents, choice),
              'The backup couldn’t be restored. Nothing on this device has changed.',
            )
            if (written !== undefined) go({ name: 'done', written })
          }}
        />
      )}

      <div role="status">
        {busy && step.name === 'enter-words' && <p className="mt-3">Unlocking and checking the file.</p>}
        {step.name === 'done' && (
          <p className="mt-3 font-semibold">
            {step.written === 0
              ? 'Finished. Nothing on this device needed to change.'
              : `Restored ${count(step.written, 'piece of work', 'pieces of work')}.`}
          </p>
        )}
      </div>
      {problem && (
        <p role="alert" className="mt-4 border-l-4 border-alert pl-4 font-semibold text-alert">
          {problem}
        </p>
      )}
      {step.name === 'done' && (
        <a href="#/" className="button button-main mt-5">
          See my work
        </a>
      )}
    </section>
  )
}

function ChooseFile({ onFile }: { onFile: (file: File) => void }) {
  return (
    <>
      <p className="mt-3">
        Choose a file ending in <strong>.tpbackup</strong>. You’ll need its secret words. You’ll see what’s
        inside before anything changes.
      </p>
      {/* No file type filter here, because iPads grey out types they don't know. */}
      <label className="button mt-5 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink">
        Choose backup file
        <input
          type="file"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = '' // Lets the same file be chosen again.
            if (file) onFile(file)
          }}
        />
      </label>
    </>
  )
}

interface EnterWordsProps {
  fileName: string
  busy: boolean
  onWords: (words: string) => void
  onCancel: () => void
}

function EnterWords({ fileName, busy, onWords, onCancel }: EnterWordsProps) {
  const [words, setWords] = useState('')
  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (words.trim()) onWords(words)
  }
  return (
    <form onSubmit={submit} className="mt-3">
      <label className="block">
        Secret words for <strong className="wrap-anywhere">{fileName}</strong>
        <input
          autoFocus
          className="field mt-2"
          value={words}
          onChange={(event) => setWords(event.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
      </label>
      <div className="mt-5 flex flex-wrap gap-3">
        <button className="button button-main" disabled={busy || !words.trim()}>
          Open backup
        </button>
        <button type="button" className="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

const CHOICES: { value: ClashChoice; label: string }[] = [
  { value: 'keep-both', label: 'Keep both. The backup’s version is added as a copy.' },
  { value: 'use-newest', label: 'Use whichever was changed last. The older one is replaced.' },
  { value: 'keep-mine', label: 'Keep what’s on this device.' },
]

interface ConfirmProps {
  createdAt: number
  plan: RestorePlan
  onConfirm: (choice: ClashChoice) => void
  onCancel: () => void
}

function Confirm({ createdAt, plan, onConfirm, onCancel }: ConfirmProps) {
  const [choice, setChoice] = useState<ClashChoice>('keep-both')
  const { added, unchanged, clashes } = plan
  return (
    <form
      className="mt-3"
      onSubmit={(event) => {
        event.preventDefault()
        onConfirm(choice)
      }}
    >
      <p>This backup was made {describeDay(createdAt)}. It has:</p>
      <ul className="mt-2 list-disc pl-6">
        <li>{count(added.length, 'piece of work', 'pieces of work')} to add</li>
        {unchanged.length > 0 && <li>{unchanged.length} already on this device</li>}
        {clashes.length > 0 && <li>{clashes.length} that differ from the version on this device</li>}
      </ul>
      {clashes.length > 0 && (
        <fieldset className="mt-5">
          <legend className="font-semibold">
            What should happen to {clashes.length === 1 ? `“${clashes[0]!.mine.title}”` : 'the ones that differ'}?
          </legend>
          {CHOICES.map(({ value, label }) => (
            <label key={value} className="mt-1 flex min-h-11 items-center gap-3">
              <input
                type="radio"
                name="clash"
                className="size-5 shrink-0 accent-ink"
                checked={choice === value}
                onChange={() => setChoice(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        <button className="button button-main">Restore this backup</button>
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function explain(error: unknown): string {
  if (error instanceof BackupError) {
    switch (error.problem) {
      case 'not-a-backup':
        return 'That isn’t a Teacher’s Pet backup. Look for a file ending in .tpbackup.'
      case 'newer-version':
        return 'This backup came from a newer version of Teacher’s Pet. Reload this page to update, then try again.'
      case 'wrong-words':
        return 'Those words don’t open this file. Check the spelling and order. If they’re right, the file may be damaged.'
      case 'damaged':
        return 'This file is damaged, so none of it was restored. Try an earlier backup.'
      case 'too-large':
        return 'This file is too large to be opened here. Backups can be up to 500 MB.'
    }
  }
  console.error(error)
  return 'The file couldn’t be opened. Nothing on this device has changed.'
}
