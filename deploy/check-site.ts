import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { securityHeaders } from '../security-headers.ts'

// Fails unless a published site serves exactly the files in dist/, with every security header:
// node deploy/check-site.ts https://example.org
const site = process.argv[2]
if (!site) throw new Error('Give the address of the site to check')

const types: Record<string, RegExp> = {
  '.html': /^text\/html/,
  '.js': /^(text|application)\/javascript/,
  // The PDF reader's worker, which won't start if it's sent as anything else.
  '.mjs': /^(text|application)\/javascript/,
  '.css': /^text\/css/,
  '.svg': /^image\/svg\+xml/,
  '.webmanifest': /^application\/manifest\+json/,
}

async function problemsWith(file: string): Promise<string[]> {
  const response = await fetch(new URL(file, site), { redirect: 'error' })
  if (!response.ok) return [`answered ${response.status}`]
  const problems: string[] = []
  if (!Buffer.from(await response.arrayBuffer()).equals(readFileSync(join('dist', file))))
    problems.push('is not the file that was built')
  const type = response.headers.get('content-type') ?? 'no type'
  if (!(types[extname(file)] ?? /./).test(type)) problems.push(`was sent as ${type}`)
  for (const [name, value] of Object.entries(securityHeaders))
    if (response.headers.get(name) !== value) problems.push(`has the wrong ${name}`)
  return problems
}

const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice('dist/'.length))
if (!files.includes('index.html')) throw new Error('dist/ has no built site')

const failures: string[] = []
const queue = [...files]
await Promise.all(
  Array.from({ length: 10 }, async () => {
    for (let file = queue.pop(); file; file = queue.pop())
      for (const problem of await problemsWith(file)) failures.push(`${file} ${problem}`)
  }),
)
if (failures.length) {
  console.error(failures.join('\n'))
  process.exit(1)
}
console.log(`${site} is serving all ${files.length} files with the right headers.`)
