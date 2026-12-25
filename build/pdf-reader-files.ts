import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'

const root = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string }

/**
 * pdf.js looks these up by name while it reads a PDF: typefaces for PDFs that
 * don't include their own, and JavaScript decoders for scanned pages. The faster
 * WebAssembly decoders would need a weaker Content Security Policy.
 */
const files = new Map([
  ...readdirSync(join(root, 'standard_fonts')).map((name) => [name, join(root, 'standard_fonts', name)] as const),
  ...['openjpeg_nowasm_fallback.js', 'jbig2_nowasm_fallback.js'].map(
    (name) => [name, join(root, 'wasm', name)] as const,
  ),
])

/** Serves pdf.js's extra files from this site, so the service worker keeps them for offline use. */
export function pdfReaderFiles(): Plugin {
  const folder = `pdf-reader-${version}/`
  return {
    name: 'teachers-pet-pdf-reader-files',
    config: () => ({ define: { __PDF_READER_FILES__: JSON.stringify(`/${folder}`) } }),
    configureServer(server) {
      server.middlewares.use(`/${folder}`, (request, response, next) => {
        const path = files.get(request.url?.slice(1).split('?')[0] ?? '')
        if (!path) return next()
        if (path.endsWith('.js')) response.setHeader('Content-Type', 'text/javascript')
        response.end(readFileSync(path))
      })
    },
    generateBundle() {
      for (const [name, path] of files) {
        this.emitFile({ type: 'asset', fileName: folder + name, source: readFileSync(path) })
      }
    },
  }
}
