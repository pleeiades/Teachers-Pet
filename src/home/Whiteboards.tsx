import { SCREENS, screenHref } from '../whiteboard/screens.ts'

/** Screens for the whole class to watch, drawn as small whiteboards. */
export function Whiteboards() {
  if (SCREENS.length === 0) return null
  return (
    <section aria-labelledby="whiteboard" className="mt-12">
      <h2 id="whiteboard" className="text-xl font-bold">
        On the whiteboard
      </h2>
      <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:gap-8">
        {SCREENS.map((screen) => (
          <li key={screen.path}>
            <a href={screenHref(screen)} className="group flex items-center gap-4">
              <span className="whiteboard" aria-hidden="true">
                <screen.Picture />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold underline-offset-4 group-hover:underline">{screen.name}</span>
                <span className="block text-quiet">{screen.description}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
