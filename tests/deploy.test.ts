import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, test } from 'vitest'
import { securityHeaders } from '../security-headers.ts'

test('the AWS setup sends the same security headers the app is tested with', () => {
  const template = readFileSync('deploy/site.yaml', 'utf8')
  const code = /FunctionCode: \|\n((?: {8}.*\n)+)/.exec(template)?.[1]
  const headers: Record<string, { value: string }> = {}
  runInNewContext(`${code}; handler(event)`, { event: { response: { headers } } })
  const sent = Object.entries(headers).map(([name, { value }]) => [name, value])
  const wanted = Object.entries(securityHeaders).map(([name, value]) => [name.toLowerCase(), value])
  expect(Object.fromEntries(sent)).toEqual(Object.fromEntries(wanted))
})
