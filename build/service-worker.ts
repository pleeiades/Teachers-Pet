import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/**
 * Writes sw.js with a list of every built file, so the app opens offline.
 * It is hand-written because the usual plugin brings in hundreds of packages,
 * and a tampered package is the most serious threat in the system design.
 */
export function serviceWorker(): Plugin {
  let publicDir = ''
  return {
    name: 'teachers-pet-service-worker',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const hash = createHash('sha256')
        const files: string[] = []
        for (const output of Object.values(bundle)) {
          // Every browser this app supports reads woff2, so the older fonts aren't stored.
          if (output.fileName.endsWith('.woff')) continue
          files.push('/' + output.fileName)
          hash.update(output.fileName)
          hash.update(output.type === 'chunk' ? output.code : output.source)
        }
        for (const name of readdirSync(publicDir)) {
          files.push('/' + name)
          hash.update(name)
          hash.update(readFileSync(join(publicDir, name)))
        }
        const template = readFileSync(join(import.meta.dirname, 'sw.template.js'), 'utf8')
        hash.update(template)
        const source = template
          .replace('__VERSION__', JSON.stringify(hash.digest('hex').slice(0, 16)))
          .replace('__FILES__', JSON.stringify(files.sort()))
        this.emitFile({ type: 'asset', fileName: 'sw.js', source })
      },
    },
  }
}
