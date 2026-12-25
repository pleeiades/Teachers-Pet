import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { EARLIEST_DAY, LATEST_DAY, type Day } from './days.ts'

export const MAX_LABEL = 80

/** Whole or decimal, from 0 to 9999.99. Null when it isn't a number yet. */
export function readScore(typed: string): number | null {
  const tidy = typed.trim().replace(',', '.')
  return /^\d{1,4}(\.\d{1,2})?$/.test(tidy) ? Number(tidy) : null
}

/** For the browser's own message when a score isn't a number. */
export const SCORE_INPUT = {
  inputMode: 'decimal',
  autoComplete: 'off',
  pattern: '\\s*[0-9]{1,4}([.,][0-9]{1,2})?\\s*',
  title: 'A number from 0 to 9999, such as 42',
} as const

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: string
  hint?: ReactNode
  onChange: (value: string) => void
}

export function Field({ label, hint, onChange, ...input }: FieldProps) {
  const id = useId()
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-quiet">
          {hint}
        </p>
      )}
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="field mt-1.5"
        spellCheck={false}
        {...input}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

export function DayField(props: { label: string; hint?: ReactNode; value: Day; min?: Day; onChange: (day: Day) => void }) {
  return <Field type="date" required min={EARLIEST_DAY} max={LATEST_DAY} {...props} />
}

interface SavedFieldProps {
  label: string
  hint?: ReactNode
  value: string
  maxLength?: number
  list?: string
  inputMode?: 'decimal'
  placeholder?: string
  /** Returns a message to refuse the value, or null to save it. */
  check?: (value: string) => string | null
  onSave: (value: string) => void
}

/** Saves when the teacher leaves the field or presses Enter. */
export function SavedField({ value, check, onSave, label, ...rest }: SavedFieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  const finish = () => {
    if (draft === null) return
    const tidy = draft.trim()
    const refused = check?.(tidy) ?? null
    setProblem(refused)
    if (refused) return
    if (tidy !== value) onSave(tidy)
    setDraft(null)
  }

  return (
    <div>
      <Field
        {...rest}
        label={label}
        autoComplete="off"
        value={draft ?? value}
        onChange={setDraft}
        onBlur={finish}
        onKeyDown={(event) => event.key === 'Enter' && finish()}
        aria-invalid={problem !== null}
      />
      {problem && (
        <p role="alert" className="mt-1 text-sm font-semibold text-alert">
          {problem}
        </p>
      )}
    </div>
  )
}

export const needed = (value: string) => (value ? null : 'This can’t be empty.')

/** Skills to pick from. Any other wording can be typed. None is a named test. */
export function SkillSuggestions({ id }: { id: string }) {
  const skills = [
    'Letter names',
    'Letter sounds',
    'Sounds in words',
    'Made-up words',
    'Words read correctly',
    'Reading accuracy',
    'Reading comprehension',
  ]
  return (
    <datalist id={id}>
      {skills.map((skill) => (
        <option key={skill} value={skill} />
      ))}
    </datalist>
  )
}
