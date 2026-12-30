// Firebase Cloud Messaging background handler.
// Config arrives via query string from src/integrations.js registerPush()
// (Firebase web config values are public identifiers, not secrets).
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js')
try {
  const q = new URL(self.location.href).searchParams
  firebase.initializeApp({
    apiKey: q.get('apiKey'), authDomain: q.get('authDomain'), projectId: q.get('projectId'),
    messagingSenderId: q.get('messagingSenderId'), appId: q.get('appId'),
  })
  const messaging = firebase.messaging()
  messaging.onBackgroundMessage(payload => {
    const title = payload.notification?.title || 'StackRide'
    self.registration.showNotification(title, {
      body: payload.notification?.body || 'You have a StackRide update.',
      icon: '/icon-192.png', badge: '/icon-192.png',
      data: { url: payload.fcmOptions?.link || payload.data?.url || '/' },
    })
  })
} catch (e) { /* not configured: local notifications remain the fallback */ }
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = e.notification.data?.url || '/'
  e.waitUntil(clients.matchAll({ type: 'window' }).then(list => {
    for (const c of list) if ('focus' in c) { c.navigate(url); return c.focus() }
    return clients.openWindow(url)
  }))
})
