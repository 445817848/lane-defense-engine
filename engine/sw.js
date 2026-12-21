// The app's offline store. It sits at the top of the game folder because a service worker may only
// serve the folder it lives in. Fresh files are taken from the network when there is one, and kept;
// with no network the kept copy is used, so the installed app starts and plays offline.
const CACHE = 'lane-defense-v5'
const FILES = ['./', 'index.html', 'engine.js', 'script.js', 'judge.js', 'judge-worker.js', 'music.js', 'sound.js', 'art.js', 'scene.js', 'artpack.js', 'skin.js', 'concept.html',
  'phone.js', 'phone.css', 'app/install.js', 'app/manifest.webmanifest', 'app/icon-192.png', 'app/icon-512.png', 'app/icon-maskable-512.png', 'packs/index.json', 'arts/index.json']

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await cache.addAll(FILES)
    const ids = await (await fetch('packs/index.json')).json()          // the packs the game ships with
    await cache.addAll(ids.map((id) => `packs/${encodeURIComponent(id)}.json`))
    const idx = await (await fetch('arts/index.json')).json().catch(() => null)   // the kits (figure art) and looks it ships with, and the pictures they name
    const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [])
    for (const id of Array.isArray(idx) ? list(idx) : [...list(idx && idx.kits), ...list(idx && idx.arts)]) {
      const url = `arts/${encodeURIComponent(id)}.json`, res = await fetch(url)
      if (!res.ok) continue
      await cache.put(url, res.clone())
      const art = await res.json().catch(() => null)
      for (const side of ['defenders', 'attackers']) for (const u of Object.values((art && art[side]) || {})) {
        const src = u && u.image && u.image.src
        if (typeof src === 'string' && /^[a-z0-9_]+\.(png|webp)$/.test(src)) await cache.add('arts/' + src).catch(() => {})
      }
    }
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    try {
      const res = await fetch(e.request)
      if (res.ok) cache.put(e.request, res.clone())
      return res
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || Response.error()
    }
  })())
})
