// StackRide service worker v3 — fast repeat visits, fresh deploys.
// Navigations: network-first (deploys show immediately, shell offline).
// Hashed /assets/: cache-first (immutable). Images/fonts/tiles: SWR runtime.
const C = 'stackride-v3'
const RUNTIME = 'stackride-runtime-v3'
const SHELL = ['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/icon-maskable-192.png', '/icon-maskable-512.png']
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(
    ks.filter(k => k !== C && k !== RUNTIME).map(k => caches.delete(k))
  )).then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET') return
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) return
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => {
      const x = r.clone(); caches.open(C).then(c => c.put('/', x)); return r
    }).catch(() => caches.match('/')))
    return
  }
  const hashedAsset = url.origin === self.location.origin && url.pathname.startsWith('/assets/')
  const runtime = /(^|\.)tile\.openstreetmap\.org$/.test(url.hostname)
    || url.hostname === 'images.unsplash.com'
    || url.hostname === 'fonts.gstatic.com' || url.hostname === 'fonts.googleapis.com'
    || url.hostname === 'unpkg.com'
  if (!hashedAsset && !runtime && url.origin !== self.location.origin) return
  e.respondWith(caches.match(e.request).then(hit => {
    if (hashedAsset && hit) return hit // immutable, never revalidate
    const net = fetch(e.request).then(r => {
      if (r.ok || r.type === 'opaque') {
        const x = r.clone()
        caches.open(runtime ? RUNTIME : C).then(c => c.put(e.request, x))
      }
      return r
    }).catch(() => hit)
    return hit || net
  }))
})
