import type { ReactNode } from 'react'
import { PageTitle } from '../app/Page.tsx'
import { PRIVACY_CONTACT } from './contact.ts'

/** What happens to information in the app. Each statement here must stay true, so check it when a tool changes. */
export function PrivacyPage() {
  return (
    <>
      <PageTitle tab="Privacy | Teacher’s Pet">Privacy</PageTitle>
      <p className="mt-2 max-w-prose text-lg">
        Your saved work stays on your device. It isn’t sent to us, so we can’t see it.
      </p>
      <div className="mt-8 max-w-3xl divide-y divide-line rounded-lg bg-paper px-5 md:px-7">
        <Section title="What stays on your device">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Everything you make</strong>, including students’ names, reading scores, stories and
              photos. It’s kept in this browser until you delete it.
            </li>
            <li>
              <strong>What students tap.</strong> It isn’t recorded anywhere, even on the device.
            </li>
            <li>
              <strong>Words read aloud.</strong> They’re spoken on your device, and never sent to a voice company.
            </li>
          </ul>
          <p>There are no accounts, ads, cookies or tracking.</p>
        </Section>

        <Section title="What you need to look after">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Your device.</strong> This app has no password of its own. Anyone who can use this
              browser can open your work, so lock the screen when you leave it.
            </li>
            <li>
              <strong>Backups.</strong> The file is locked with your secret words. Keep the words somewhere
              else.
            </li>
            <li>
              <strong>PDFs and printed pages.</strong> These aren’t locked. If one shows a student’s name or
              photo, follow your school’s rules for storing and sharing it.
            </li>
          </ul>
        </Section>

        <Section title="What leaves your device">
          <h3 className="font-semibold">Feedback, if you send it</h3>
          <p>Only what you enter on the feedback page is sent. It doesn’t ask who you are.</p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>Your message is stored in Sydney, and deleted after about 30 days.</li>
            <li>
              AI running in Australia writes a summary, and is told to leave out names and other personal
              details. It can miss some, so please don’t include them.
            </li>
            <li>
              The summary is kept in Notion, an online notebook that stores it in the United States. We
              haven’t set a date for deleting summaries yet.
            </li>
          </ol>
          <h3 className="pt-2 font-semibold">Requests for the app and its pictures</h3>
          <p>
            Like any website, ours is sent your internet address and told which files to load. That includes
            the library pictures and recorded words you use, but not what you type. The site runs on Amazon
            Web Services, and we don’t keep a record of visits.
          </p>
        </Section>

        <Section title="The noise meter and your class">
          <p>You can share this part with families.</p>
          <ul className="list-disc space-y-2 pl-5">
            <li>The noise meter uses the device’s microphone to measure how loud the room is.</li>
            <li>
              It doesn’t record, save or send sound. Each moment of sound is turned into a loudness level,
              then replaced by the next.
            </li>
            <li>It can’t tell who is talking or what they say.</li>
            <li>
              The teacher starts it by pressing Start listening. The microphone turns off when they press Stop
              or leave the page, and while the page is hidden.
            </li>
          </ul>
          <p>Let your class know when it’s on.</p>
        </Section>

        <Section title="Questions and complaints">
          {PRIVACY_CONTACT ? (
            <p>
              Email{' '}
              <a className="link" href={`mailto:${PRIVACY_CONTACT}`}>
                {PRIVACY_CONTACT}
              </a>
              . Please leave out students’ names.
            </p>
          ) : (
            <p>
              This app is still being tested and doesn’t have a privacy contact yet. Until it does, please
              use made-up names and work only.
            </p>
          )}
        </Section>
      </div>
      <p className="mt-5 text-sm text-quiet">Last changed 25 December 2026</p>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 py-6">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </section>
  )
}
