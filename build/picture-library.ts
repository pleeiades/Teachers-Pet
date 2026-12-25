import { createReadStream, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Connect, Plugin } from 'vite'

/**
 * Serves the copied pictures and recorded words in `library/` while developing and previewing.
 * They aren't part of the build: hosting serves the same paths from its own store.
 */
export function pictureLibrary(): Plugin {
  const serve: Connect.NextHandleFunction = (request, response, next) => {
    if (!request.url?.startsWith('/library/')) return next()
    const name = /^\/library\/(pictures\/\d{1,8}\.png|voice\/olivia\/[0-9a-f]{24}\.mp3)$/.exec(request.url)?.[1]
    const file = name && join(import.meta.dirname, '../library', name)
    if (!file || !existsSync(file)) {
      response.statusCode = 404
      response.end()
      return
    }
    response.setHeader('Content-Type', name.endsWith('.mp3') ? 'audio/mpeg' : 'image/png')
    response.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    createReadStream(file).pipe(response)
  }
  return {
    name: 'teachers-pet-picture-library',
    configureServer: (server) => void server.middlewares.use(serve),
    configurePreviewServer: (server) => void server.middlewares.use(serve),
  }
}
