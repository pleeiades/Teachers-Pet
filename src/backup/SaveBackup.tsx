import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { count, describeDay } from '../app/dates.ts'
import { attempt } from '../app/toast.ts'
import { getSetting, setSetting } from '../storage/db.ts'
import { ChooseWords } from './ChooseWords.tsx'
import { deliverFile, usesShareSheet } from './deliver.ts'
import { BackupError, makeBackupKey } from './format.ts'
import { makeBackup, markBackedUp, type ReadyBackup } from './save.ts'
import { useBackupStatus } from './status.ts'

type Step =
  | { name: 'start' }
  | { name: 'working' }
  /** Made, but the teacher still has to choose where it goes. */
  | { name: 'ready'; backup: ReadyBackup }
  | { name: 'saved'; backup: ReadyBackup }

export function SaveBackup() {
  const status = useBackupStatus()
  const savedKey = useLiveQuery(() => getSetting('backupKey'))
  const [step, setStep] = useState<Step>({ name: 'start' })
  const [changingWords, setChangingWords] = useState(false)
  if (!status || savedKey === undefined) return null

  /** With no words, the backup is locked with the same ones as last time. */
  const make = async (words?: string) => {
    setStep({ name: 'working' })
    const backup = await attempt(async () => {
      const key = words === undefined ? savedKey! : await makeBackupKey(words)
      const made = await makeBackup(key)
      if (words !== undefined) await setSetting('backupKey', key)
      return made
    }, explainFailure)
    setChangingWords(false)
    if (!backup) return setStep({ name: 'start' })
    // Share sheets only open straight after a press, and making the file takes too long for that.
    if (usesShareSheet(backup.file)) setStep({ name: 'ready', backup })
    else await deliver(backup)
  }

  const deliver = async (backup: ReadyBackup) => {
    const delivered = await attempt(async () => {
      const chosen = await deliverFile(backup.file)
      if (chosen) await markBackedUp(backup)
      return chosen
    }, 'The backup file couldn’t be saved. Try again.')
    setStep(delivered ? { name: 'saved', backup } : { name: 'ready', backup })
  }

  return (
    <section aria-labelledby="save-title" className="rounded-lg bg-paper p-5 md:p-7">
      <h2 id="save-title" className="text-xl font-bold">
        Make a backup
      </h2>

      {status.itemCount === 0 && <p className="mt-3">There’s no saved work on this device to back up yet.</p>}

      {status.itemCount > 0 && step.name === 'start' && (
        <>
          <p className="mt-3">
            {count(status.itemCount, 'piece of work', 'pieces of work')} on this device.{' '}
            {status.lastBackupAt === null
              ? 'Not backed up yet.'
              : `Last backup: ${describeDay(status.lastBackupAt)}.`}
          </p>
          {savedKey && !changingWords ? (
            <>
              <p className="mt-3">This backup will open with the same secret words as your last one.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button className="button button-main" onClick={() => void make()}>
                  Save backup
                </button>
                <button className="button" onClick={() => setChangingWords(true)}>
                  I’ve lost my words
                </button>
              </div>
            </>
          ) : (
            <ChooseWords
              replacing={savedKey !== null}
              onChosen={(words) => void make(words)}
              onCancel={savedKey ? () => setChangingWords(false) : undefined}
            />
          )}
        </>
      )}

      <div role="status">
        {step.name === 'working' && <p className="mt-3">Locking your backup. This can take a few seconds.</p>}
        {step.name === 'ready' && <p className="mt-3">Your backup is ready. Choose where to keep it.</p>}
        {step.name === 'saved' && (
          <>
            <p className="mt-3 font-semibold">
              Backup saved as <span className="wrap-anywhere">{step.backup.file.name}</span>
            </p>
            <p className="mt-2">
              Check it’s where you expect, such as your Downloads folder, then copy it somewhere off this
              device. Keep your secret words in a different place from the file.
            </p>
          </>
        )}
      </div>
      {step.name === 'ready' && (
        <button className="button button-main mt-5" onClick={() => void deliver(step.backup)}>
          Choose where to save
        </button>
      )}
      {step.name === 'saved' && (
        <button className="button mt-5" onClick={() => setStep({ name: 'start' })}>
          Done
        </button>
      )}
    </section>
  )
}

function explainFailure(error: unknown): string {
  return error instanceof BackupError && error.problem === 'too-large'
    ? 'There’s too much saved work for one backup. The limit is 500 MB.'
    : 'The backup couldn’t be made. Your work is still saved on this device.'
}
