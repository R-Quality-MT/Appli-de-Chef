const cacheName = 'toque-' + version
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(files.map((path) => new Request(path, { cache: 'reload' })))),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('toque-') && key !== cacheName) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('message', (event) => {
  if (event.data === 'ACTIVATE') self.skipWaiting()
  if (event.data === 'READY')
    event.waitUntil(
      caches.open(cacheName).then(async (cache) => {
        const paths = (await cache.keys()).map((req) => new URL(req.url).pathname)
        event.ports[0].postMessage(files.every((path) => paths.includes(path)))
      }),
    )
})
self.addEventListener('fetch', (event) => {
  const { request } = event,
    url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/__/'))
    return
  const path = request.mode === 'navigate' ? '/index.html' : url.pathname
  if (files.includes(path))
    event.respondWith(
      caches.open(cacheName).then(async (cache) => (await cache.match(path)) || fetch(request)),
    )
})
