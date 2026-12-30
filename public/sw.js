// StackRide service worker v4 — fast repeat visits, fresh deploys, no black screens.
// Navigations: network-first (deploys show immediately, shell offline).
// Hashed /assets/: cache-first (immutable) — but NEVER cache/serve HTML for an
// asset request: after a deploy a stale chunk URL must fail cleanly (504) so
// the app can auto-reload, not poison the cache with index.html.
// Images/fonts/tiles: SWR runtime.
const C = 'stackride-v4'
const RUNTIME = 'stackride-runtime-v4'
const SHELL = ['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/icon-maskable-192.png', '/icon-maskable-512.png']
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(
    ks.filter(k => k !== C && k !== RUNTIME).map(k => caches.delete(k))
  )).then(() => self.clients.claim()))
})
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting()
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
      const type = r.headers.get('content-type') || ''
      // Stale chunk after a deploy: SPA fallback returns index.html (200,
      // text/html). Serving/caching that as JS breaks the dynamic import and
      // used to black-screen the app. Fail cleanly instead.
      if (hashedAsset && type.includes('text/html')) {
        return new Response('Stale asset — reload for the latest version', { status: 504, headers: { 'content-type': 'text/plain' } })
      }
      if (r.ok || r.type === 'opaque') {
        const x = r.clone()
        caches.open(runtime ? RUNTIME : C).then(c => c.put(e.request, x))
      }
      return r
    }).catch(() => hit || new Response('Offline', { status: 504, headers: { 'content-type': 'text/plain' } }))
    return hit || net
  }))
})
