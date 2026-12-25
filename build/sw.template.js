// Keeps a copy of the app's own files so it opens without internet.
// It never sees saved work, which lives in the browser's database.
const CACHE = 'app-' + __VERSION__
const FILES = __FILES__

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((name) => name.startsWith('app-') && name !== CACHE).map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

// The page asks for this when the teacher accepts an update.
self.addEventListener('message', (event) => {
  if (event.origin !== self.location.origin) return
  if (event.data === 'use-new-version') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return
  const file = event.request.mode === 'navigate' ? '/index.html' : url.pathname
  if (!FILES.includes(file)) return
  event.respondWith(
    caches.open(CACHE).then(async (cache) => (await cache.match(file)) ?? fetch(event.request)),
  )
})
