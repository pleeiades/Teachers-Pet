import { PageTitle } from '../app/Page.tsx'
import { RestoreBackup } from './RestoreBackup.tsx'
import { SaveBackup } from './SaveBackup.tsx'

export function BackupPage() {
  return (
    <>
      <PageTitle tab="Backup | Teacher’s Pet">Back up and restore</PageTitle>
      <p className="mt-2 max-w-prose text-quiet">
        A backup is one locked file with all your work in it. Use it if this device is lost, or to move your
        work to another device.
      </p>
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
        <SaveBackup />
        <RestoreBackup />
      </div>
    </>
  )
}
