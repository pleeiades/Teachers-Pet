import { createReadStream, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Connect, Plugin } from 'vite'

/**
 * Serves the copied pictures in `library/` while developing and previewing.
 * They aren't part of the build: hosting serves the same paths from its own store.
 */
export function pictureLibrary(): Plugin {
  const serve: Connect.NextHandleFunction = (request, response, next) => {
    if (!request.url?.startsWith('/library/')) return next()
    const name = /^\/library\/pictures\/(\d{1,8}\.png)$/.exec(request.url)?.[1]
    const file = name && join(import.meta.dirname, '../library/pictures', name)
    if (!file || !existsSync(file)) {
      response.statusCode = 404
      response.end()
      return
    }
    response.setHeader('Content-Type', 'image/png')
    response.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    createReadStream(file).pipe(response)
  }
  return {
    name: 'teachers-pet-picture-library',
    configureServer: (server) => void server.middlewares.use(serve),
    configurePreviewServer: (server) => void server.middlewares.use(serve),
  }
}
