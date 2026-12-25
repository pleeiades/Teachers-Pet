/**
 * Finds saved students' names in a message, so the teacher can take them out
 * before sending. The check happens on the device. It can't know about
 * students who aren't saved here.
 */
export function namesIn(text: string, studentNames: string[]): string[] {
  const has = (name: string, flags = 'u') =>
    new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, flags).test(text)

  const found = new Set<string>()
  for (const name of studentNames) {
    const full = name.trim()
    if (full === '') continue
    if (has(full, 'iu')) {
      found.add(full)
      continue
    }
    // Part of a name must match its capitals, so "will" isn't mistaken for Will.
    for (const part of full.split(/\s+/)) if (part.length > 1 && has(part)) found.add(part)
  }
  return [...found]
}
