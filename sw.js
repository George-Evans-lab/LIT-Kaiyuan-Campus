// Each deployed subdirectory has its own complete-version pointer. The page
// publishes it only after every resource has been stored and checked.
const scope = self.registration.scope
const prefix = 'kaiyuan:' + scope + ':'
const catalog = new URL('offline-files.json', scope).href
const entry = new URL('index.html', scope).href

self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

async function savedResponse(url) {
  const active = await caches.match(catalog, { cacheName: prefix + 'active' })
  if (!active || url === catalog) return active
  const { version } = await active.json()
  return caches.match(url === scope ? entry : url, { cacheName: prefix + version })
}

async function deliver(request, url) {
  // The entry and catalog can announce a new deployment. Hashed asset names
  // keep every saved JS and CSS bundle tied to its exact release.
  const immutable = url.startsWith(scope + 'assets/') && request.cache !== 'reload'
  if (immutable) {
    const local = await savedResponse(url)
    if (local) return local
  }
  try {
    const response = await fetch(request)
    if (response.ok || response.status < 500) return response
    return (await savedResponse(url)) || response
  } catch (error) {
    const local = await savedResponse(url)
    if (local) return local
    throw error
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  if (request.cache === 'no-store' && request.url !== catalog) return
  const url = new URL(request.url)
  url.search = ''
  event.respondWith(deliver(request, url.href))
})
