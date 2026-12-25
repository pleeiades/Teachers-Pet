import { useState, type SubmitEvent } from 'react'
import { Dialog } from '../app/Dialog.tsx'
import { studentHref } from '../app/router.ts'
import { attempt } from '../app/toast.ts'
import { getSetting, setSetting } from '../storage/db.ts'
import type { Tool } from '../tools/registry.ts'

/** Opens the student's page. The first time, it asks how the teacher wants to leave it. */
export function OpenStudentView({ tool, id, disabled }: { tool: Tool; id: string; disabled: boolean }) {
  const [settingUp, setSettingUp] = useState<{ thenOpen: boolean } | null>(null)

  // Replaces this page in the history, so Back can't bring a student to the editor.
  const open = () => location.replace(studentHref(tool, id))
  const press = async () => {
    const chosen = await getSetting('studentView').catch(() => null)
    if (chosen) open()
    else setSettingUp({ thenOpen: true })
  }

  return (
    <>
      <button className="button button-main" disabled={disabled} onClick={() => void press()}>
        Tap and hear
      </button>
      <button className="button" onClick={() => setSettingUp({ thenOpen: false })}>
        Student settings
      </button>
      {settingUp && (
        <StudentSettings
          action={settingUp.thenOpen ? 'Open the board' : 'Save'}
          onClose={() => setSettingUp(null)}
          onSave={async (pin) => {
            await attempt(() => setSetting('studentView', { pin }), 'Your choice couldn’t be saved.')
            setSettingUp(null)
            if (settingUp.thenOpen) open()
          }}
        />
      )}
    </>
  )
}

function StudentSettings({
  action,
  onSave,
  onClose,
}: {
  action: string
  onSave: (pin: string | null) => Promise<void>
  onClose: () => void
}) {
  const [usePin, setUsePin] = useState(false)
  const [pin, setPin] = useState('')
  const ready = !usePin || pin.length === 4

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (ready) void onSave(usePin ? pin : null)
  }

  return (
    <Dialog label="Student settings" className="max-w-lg" onClose={onClose}>
      <form onSubmit={submit}>
        <h2 className="text-xl font-bold">When a student has the device</h2>
        <p className="mt-2">
          The board fills the screen with no menus. To leave, hold the button in the corner. You can ask for a
          PIN as well.
        </p>
        <fieldset className="mt-3">
          <legend className="sr-only">How to leave the student’s page</legend>
          <Choice label="Press and hold" checked={!usePin} onChoose={() => setUsePin(false)} />
          <Choice label="Press and hold, then a PIN" checked={usePin} onChoose={() => setUsePin(true)} />
        </fieldset>
        {usePin && (
          <label className="mt-2 block">
            <span className="font-semibold">Choose four numbers</span>
            <input
              autoFocus
              className="field mt-1 text-center font-student text-2xl tracking-[0.5em]"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))}
            />
          </label>
        )}
        <p className="mt-4 border-t border-line pt-4 text-sm">
          Neither one locks the device. To keep a student in Teacher’s Pet, use <strong>Guided Access</strong>{' '}
          on an iPad (Settings, then Accessibility) or <strong>app pinning</strong> on Android.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="button button-main" disabled={!ready}>
            {action}
          </button>
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function Choice({ label, checked, onChoose }: { label: string; checked: boolean; onChoose: () => void }) {
  return (
    <label className="flex min-h-12 items-center gap-3">
      <input type="radio" name="leave" className="size-5 accent-ink" checked={checked} onChange={onChoose} />
      {label}
    </label>
  )
}
