/**
 * Records library/voice-list.json with Amazon Polly's Olivia, through the AWS CLI:
 *
 *   node scripts/record-voice.mjs LIST FOLDER [AWS CLI options, such as --profile NAME]
 *
 * It stands alone and runs on Node 18, so it can be copied to whichever computer is signed in to
 * AWS. Words already recorded are skipped, so it can be stopped and run again without paying twice.
 */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const [listFile, folder, ...options] = process.argv.slice(2)
if (!listFile || !folder) throw new Error('Give the list and the folder to record into')

/** Polly allows eight neural requests a second. */
const AT_ONCE = 6
const AWS = process.env.AWS_CLI ?? 'aws'

const list = JSON.parse(readFileSync(listFile, 'utf8'))
mkdirSync(folder, { recursive: true })
for (const { name } of list) if (!/^[0-9a-f]{24}$/.test(name)) throw new Error(`${name} is not a recording's name`)
const waiting = list.filter(({ name }) => !existsSync(join(folder, `${name}.mp3`)))
console.log(`${waiting.length} of ${list.length} to record.`)

async function record({ name, text, ssml }) {
  const file = join(folder, `${name}.mp3`)
  const args = [
    ...['polly', 'synthesize-speech', '--engine', 'neural', '--voice-id', 'Olivia', '--language-code', 'en-AU'],
    ...['--output-format', 'mp3', '--sample-rate', '24000', '--text-type', ssml ? 'ssml' : 'text'],
    ...[`--text=${ssml ?? text}`, ...options, `${file}.part`],
  ]
  await run(AWS, args, { env: { ...process.env, AWS_RETRY_MODE: 'adaptive', AWS_MAX_ATTEMPTS: '8' } })
  if (statSync(`${file}.part`).size < 500) throw new Error('is empty')
  // Renamed once complete, so stopping part-way never leaves half a word.
  renameSync(`${file}.part`, file)
}

let done = 0
const failed = []
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      try {
        await record(next)
      } catch (error) {
        failed.push(`${next.word}: ${String(error.stderr || error.message).trim()}`)
        // Something is wrong with every request, such as an expired sign-in.
        if (failed.length > 25) waiting.length = 0
      }
      if (++done % 500 === 0) console.log(`${done} done`)
    }
  }),
)
console.log(`Recorded ${done - failed.length}.`)
if (failed.length > 0) {
  console.error(failed.join('\n'))
  process.exitCode = 1
}
