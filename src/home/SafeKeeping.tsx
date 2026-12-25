import { useEffect, useState } from 'react'
import { count, describeDay } from '../app/dates.ts'
import { useBackupStatus } from '../backup/status.ts'
import { getProtection, isInstalled, isSafari } from '../storage/protection.ts'

/** Says where work is kept, how safe it is, and the one thing to do about it. */
export function SafeKeeping() {
  const status = useBackupStatus()
  const atRisk = useSafariRisk()
  if (!status) return null
  const { itemCount, lastBackupAt, waiting, due } = status

  return (
    <section aria-labelledby="safe-keeping">
      <h2 id="safe-keeping" className="text-xl font-bold">
        Keeping your work safe
      </h2>
      <p className="mt-3">
        Everything you make is saved on this device only. It isn’t sent anywhere, so there’s no other copy
        unless you make one.
      </p>
      {itemCount > 0 && (
        <>
          <p className={`mt-3 ${due ? 'font-semibold text-alert' : ''}`}>
            {lastBackupAt === null
              ? 'You haven’t made a backup yet.'
              : `Last backup: ${describeDay(lastBackupAt)}. ${
                  waiting === 0 ? 'Nothing has changed since.' : `${count(waiting, 'change')} since.`
                }`}
          </p>
          <a href="#/backup" className={`button mt-4 ${due ? 'button-main' : ''}`}>
            Back up my work
          </a>
        </>
      )}
      {itemCount === 0 && (
        <a href="#/backup" className="button mt-4">
          Restore from a backup
        </a>
      )}
      {atRisk && <SafariAdvice hasWork={itemCount > 0} />}
    </section>
  )
}

function SafariAdvice({ hasWork }: { hasWork: boolean }) {
  return (
    <div className="mt-6 border-l-4 border-alert pl-4">
      <h3 className="font-bold">Safari can delete saved work</h3>
      <p className="mt-1">
        It may clear this page’s work if you use Safari for a week without opening it. To prevent that,
        press Share, then Add to Home Screen or Add to Dock, and open Teacher’s Pet from there.
      </p>
      {hasWork && (
        <p className="mt-2">
          The new app starts empty. Back up here first, then restore the backup in the new app.
        </p>
      )}
    </div>
  )
}

function useSafariRisk(): boolean {
  const [atRisk, setAtRisk] = useState(false)
  useEffect(() => {
    if (!isSafari() || isInstalled()) return
    void getProtection().then((protection) => setAtRisk(protection !== 'protected'))
  }, [])
  return atRisk
}
