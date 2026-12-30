// StackRide service worker — offline app shell, network-first pages.
const C = 'stackride-v2'
const SHELL = ['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/icon-maskable-192.png', '/icon-maskable-512.png']
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return
  if (e.request.mode === 'navigate') {
    // Network-first so deploys show immediately; offline falls back to shell.
    e.respondWith(fetch(e.request).then(r => {
      const x = r.clone(); caches.open(C).then(c => c.put('/', x)); return r
    }).catch(() => caches.match('/')))
    return
  }
  // Stale-while-revalidate for static assets.
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => {
      if (r.ok) { const x = r.clone(); caches.open(C).then(c => c.put(e.request, x)) }
      return r
    }).catch(() => hit)
    return hit || net
  }))
})
