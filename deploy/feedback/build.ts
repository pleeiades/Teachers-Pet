import { readFileSync, writeFileSync } from 'node:fs'

// Puts the two functions inside the AWS template, so there's one file to upload:
// npm run feedback-stack
const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8')

export function buildStack(): string {
  return read('stack.yaml').replace(/^( +)# (\w+\.cjs)$/gm, (_, indent: string, file: string) =>
    read(file).trimEnd().replace(/^(?=.)/gm, indent),
  )
}

if (import.meta.main) writeFileSync(new URL('../feedback.yaml', import.meta.url), buildStack())
