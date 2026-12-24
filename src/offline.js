const root = new URL('./', document.baseURI).href
const prefix = 'kaiyuan:' + root + ':'
const catalog = new URL('offline-files.json', root).href
const script = new URL('sw.js', root).href
const supported =
  !import.meta.env.DEV && window.isSecureContext && 'serviceWorker' in navigator && 'caches' in window

async function release() {
  const response = await fetch(catalog, { cache: 'no-store' })
  if (!response.ok) throw new Error('离线清单暂时无法访问，请联网后重试。')
  const manifest = await response.json()
  if (!manifest.files?.length || !manifest.version || !manifest.size)
    throw new Error('离线清单无效，请刷新后重试。')
  return manifest
}

async function isComplete(manifest) {
  const registration = await navigator.serviceWorker.getRegistration(root)
  if (registration?.scope !== root || registration?.active?.scriptURL !== script) return false
  const local = await caches.match(catalog, { cacheName: prefix + 'active' })
  if (!local || (await local.json()).version !== manifest.version) return false
  const cache = await caches.open(prefix + manifest.version)
  const stored = new Set((await cache.keys()).map((request) => request.url))
  return manifest.files.every((file) => stored.has(new URL(file.path, root).href))
}

export async function offlineInfo() {
  if (!supported) return { ready: false, supported: false, size: 0 }
  const manifest = await release()
  return { ready: await isComplete(manifest), supported: true, size: manifest.size }
}

async function activate() {
  const registration = await navigator.serviceWorker.register(script, { scope: root, updateViaCache: 'none' })
  const worker = registration.installing || registration.waiting || registration.active
  if (!worker) throw new Error('无法启动离线服务。')
  await new Promise((resolve, reject) => {
    function check() {
      if (worker.state !== 'activated' && worker.state !== 'redundant') return
      worker.removeEventListener('statechange', check)
      if (worker.state === 'activated') resolve()
      else reject(new Error('离线服务启动失败，请刷新后重试。'))
    }
    worker.addEventListener('statechange', check)
    check()
  })
}

async function download(onProgress) {
  onProgress(0)
  const manifest = await release()
  if (await isComplete(manifest)) return onProgress(1)
  const name = prefix + manifest.version
  const assets = await caches.open(name)
  let done = 0
  for (const file of manifest.files) {
    const url = new URL(file.path, root).href
    if (!url.startsWith(root)) throw new Error('离线资源地址无效。')
    // Keep verified files on interruption. A change to any asset changes the
    // version, so partial downloads are reusable only for this same build.
    if (!(await assets.match(url))) {
      const response = await fetch(url, { cache: 'no-store', integrity: file.integrity })
      if (!response.ok) throw new Error('资源下载失败，请联网后重试。')
      await assets.put(url, response)
    }
    done += file.size
    onProgress((0.98 * done) / manifest.size)
  }
  await activate()
  const active = await caches.open(prefix + 'active')
  await active.put(catalog, Response.json(manifest))
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key !== name && key !== prefix + 'active') await caches.delete(key)
  }
  onProgress(1)
}

export async function installOffline(onProgress = () => {}) {
  if (!supported) throw new Error('请通过 HTTPS 或 localhost 打开正式部署版。')
  if (navigator.locks) return navigator.locks.request(prefix + 'download', () => download(onProgress))
  return download(onProgress)
}
