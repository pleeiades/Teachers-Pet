import { useState, type SubmitEvent } from 'react'
import { PageTitle } from '../app/Page.tsx'
import { db } from '../storage/db.ts'
import { TOOLS } from '../tools/registry.ts'
import { checkMessage, LONGEST_MESSAGE, type FeedbackMessage, type FeedbackType } from './message.ts'
import { namesIn } from './names.ts'
import { sendFeedback } from './send.ts'

const TYPES: { value: FeedbackType; label: string }[] = [
  { value: 'idea', label: 'I have an idea' },
  { value: 'problem', label: 'Something isn’t working' },
  { value: 'other', label: 'Something else' },
]

type Step = 'writing' | 'sending' | 'sent'
type Problem = { kind: 'empty' } | { kind: 'failed' } | { kind: 'names'; names: string[] }

export function FeedbackPage() {
  const [step, setStep] = useState<Step>('writing')
  const [type, setType] = useState<FeedbackType>('idea')
  const [about, setAbout] = useState<FeedbackMessage['about']>('app')
  const [text, setText] = useState('')
  const [problem, setProblem] = useState<Problem | null>(null)

  const send = async (namesChecked: boolean) => {
    const message = checkMessage({ type, about, text })
    if (!message) return setProblem({ kind: 'empty' })
    setStep('sending')
    setProblem(null)
    try {
      if (!namesChecked) {
        const students = await db.students.toArray()
        const names = namesIn(message.text, students.map((student) => student.name))
        if (names.length > 0) {
          setProblem({ kind: 'names', names })
          setStep('writing')
          return
        }
      }
      await sendFeedback(message)
      setText('')
      setStep('sent')
    } catch {
      setProblem({ kind: 'failed' })
      setStep('writing')
    }
  }

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    void send(false)
  }

  return (
    <>
      <PageTitle tab="Feedback | Teacher’s Pet">Send an idea or a problem</PageTitle>
      <p className="mt-2 max-w-prose text-quiet">
        Tell us what would help in your classroom, or what went wrong. Every message is read.
      </p>
      <div role="status">
        {step === 'sent' && (
          <section className="mt-8 max-w-2xl rounded-lg bg-paper p-5 md:p-7">
            <h2 className="text-xl font-bold">Thank you, it’s been sent</h2>
            <p className="mt-3">
              Messages don’t say who they’re from, so we can’t write back. If your idea is built, you’ll see
              it here in the app.
            </p>
            <button className="button mt-5" onClick={() => setStep('writing')}>
              Send another
            </button>
          </section>
        )}
      </div>
      {step !== 'sent' && (
        <form onSubmit={submit} noValidate className="mt-8 max-w-2xl rounded-lg bg-paper p-5 md:p-7">
          <fieldset>
            <legend className="font-semibold">What would you like to tell us?</legend>
            <div className="mt-1">
              {TYPES.map(({ value, label }) => (
                <label key={value} className="flex min-h-11 items-center gap-3">
                  <input
                    type="radio"
                    name="type"
                    className="size-5 accent-ink"
                    checked={type === value}
                    onChange={() => setType(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="mt-5 block font-semibold">
            Which part is it about?
            <select
              className="field mt-2 font-normal"
              value={about}
              onChange={(event) => setAbout(event.target.value as FeedbackMessage['about'])}
            >
              <option value="app">The whole app, or something new</option>
              {TOOLS.map((tool) => (
                <option key={tool.kind} value={tool.kind}>
                  {tool.name}
                </option>
              ))}
            </select>
          </label>

          <label className="mt-5 block font-semibold" htmlFor="feedback-text">
            Your message
          </label>
          <p id="feedback-advice" className="mt-1">
            Please leave out names and anything else that could identify a student, a colleague or your
            school. “A student in Year 2” is fine.
          </p>
          <textarea
            id="feedback-text"
            aria-describedby="feedback-advice"
            aria-invalid={problem?.kind === 'empty' || undefined}
            className="field mt-2 min-h-40"
            maxLength={LONGEST_MESSAGE}
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setProblem(null)
            }}
          />

          <div role="alert">
            {problem?.kind === 'empty' && <p className="mt-3 text-alert">Write a message first.</p>}
            {problem?.kind === 'failed' && (
              <p className="mt-3 text-alert">
                Your message couldn’t be sent. It’s still here, so check your internet connection and try
                again.
              </p>
            )}
            {problem?.kind === 'names' && (
              <div className="mt-3 border-l-4 border-alert pl-4">
                <p>
                  <strong>This may name a student: {problem.names.join(', ')}.</strong> Nothing has been
                  sent. Change your message, then press Send.
                </p>
                <button type="button" className="link min-h-11" onClick={() => void send(true)}>
                  It isn’t a student’s name, send it
                </button>
              </div>
            )}
          </div>

          <p className="mt-5 text-sm text-quiet">
            Only what you’ve entered on this page is sent, never your saved work. AI in Australia summarises it
            and leaves out personal details it finds, but it can miss some. The summary is kept in Notion, which
            stores it in the United States. Your original message is deleted after about 30 days.
          </p>
          <button className="button button-main mt-5" disabled={step === 'sending'}>
            {step === 'sending' ? 'Sending' : 'Send'}
          </button>
        </form>
      )}
    </>
  )
}
