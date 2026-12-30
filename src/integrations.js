// Real-launch integrations, env-gated with graceful fallback.
// Client-safe VITE_ vars only here; every secret lives in api/* server env.
import { getSupabase } from './supabase.js'

const env = import.meta.env
export const clientConfig = {
  googleMaps: Boolean(env.VITE_GOOGLE_MAPS_API_KEY),
  mapbox: Boolean(env.VITE_MAPBOX_TOKEN),
  firebase: Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID &&
    env.VITE_FIREBASE_MESSAGING_SENDER_ID && env.VITE_FIREBASE_APP_ID && env.VITE_FIREBASE_VAPID_KEY),
  supabase: Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY),
  paystack: Boolean(env.VITE_PAYSTACK_PUBLIC_KEY),
}
export const mapsConfigured = clientConfig.googleMaps || clientConfig.mapbox

async function post(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  return { status: r.status, ok: r.ok, ...j }
}
export const fetchIntegrationStatus = async () => {
  try { const r = await fetch('/api/status'); return await r.json() } catch { return { server: {} } }
}
// Maps: returns null when not configured/failed -> caller uses OSM fallback.
export async function mapsPlaces(query, cityName) {
  if (!mapsConfigured) return null
  try { const j = await post('/api/maps', { action: 'places', query, city: cityName })
    return j.configured && j.places?.length ? j.places : null } catch { return null }
}
export async function mapsDirections(points) {
  if (!mapsConfigured) return null
  try { const j = await post('/api/maps', { action: 'directions', points })
    return j.configured && j.coords?.length ? j : null } catch { return null }
}
// SMS OTP: {configured:false} means demo flow in UI.
export const smsSend = phone => post('/api/sms', { action: 'send', phone })
export const smsVerify = (phone, pinId, code) => post('/api/sms', { action: 'verify', phone, pinId, code })
// Email receipt
export const emailReceipt = payload => post('/api/email', payload)
// Driver KYC
export const kycVerify = payload => post('/api/kyc', payload)
// Paystack split / payout
export const paystackSplit = payload => post('/api/paystack-split', payload)

// Firebase Cloud Messaging via compat CDN (no bundle weight when unused).
// Token is saved to Supabase push_tokens when signed in; local notifications
// remain the fallback everywhere else.
function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve()
    const s = document.createElement('script'); s.src = src; s.onload = resolve; s.onerror = reject
    document.head.appendChild(s)
  })
}
export async function registerPush() {
  if (!clientConfig.firebase) return { configured: false, message: 'Firebase not configured — local notifications active.' }
  if (!('serviceWorker' in navigator) || !('Notification' in window))
    return { configured: true, message: 'Push not supported in this browser — local notifications active.' }
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return { configured: true, message: 'Notification permission not granted.' }
  const cfg = { apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID, messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID }
  const qs = new URLSearchParams(cfg).toString()
  const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js?' + qs)
  await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js')
  await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js')
  const app = window.firebase.apps?.length ? window.firebase.app() : window.firebase.initializeApp(cfg)
  const messaging = window.firebase.messaging(app)
  const token = await messaging.getToken({ vapidKey: env.VITE_FIREBASE_VAPID_KEY, serviceWorkerRegistration: reg })
  if (!token) return { configured: true, message: 'No push token issued — check VAPID key.' }
  localStorage.setItem('sr-push-token', token)
  const supabase = await getSupabase()
  if (supabase) {
    try { const { data } = await supabase.auth.getUser()
      if (data?.user) await supabase.from('push_tokens').upsert(
        { user_id: data.user.id, token, platform: 'web' }, { onConflict: 'token' })
    } catch { /* token kept locally */ }
  }
  return { configured: true, token, message: 'Push notifications registered ✓' }
}

// Supabase Realtime live driver GPS.
// Driver side: broadcast position (real geolocation if granted, else caller
// passes simulated coords). Rider side: subscribe to driver_locations.
export async function broadcastDriverLocation({ driverKey, lat, lng, heading = null, status = 'online' }) {
  const supabase = await getSupabase()
  if (!supabase) return false
  try {
    const { data } = await supabase.auth.getUser()
    const row = { driver_key: driverKey, lat, lng, heading, status, updated_at: new Date().toISOString() }
    if (data?.user) row.driver_id = data.user.id
    const { error } = await supabase.from('driver_locations').upsert(row, { onConflict: 'driver_key' })
    return !error
  } catch { return false }
}
export function subscribeDriverLocation(driverKey, onPos) {
  let channel = null, client = null, dead = false
  getSupabase().then(supabase => {
    if (!supabase || dead) return
    client = supabase
    channel = supabase.channel('driver-loc-' + driverKey)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'driver_locations',
        filter: `driver_key=eq.${driverKey}` }, payload => { if (payload.new) onPos(payload.new) })
      .subscribe()
  })
  return () => { dead = true; if (client && channel) client.removeChannel(channel) }
}
export function watchGeolocation(onPos, onErr) {
  if (!navigator.geolocation) { onErr && onErr(new Error('Geolocation not supported')); return () => {} }
  const id = navigator.geolocation.watchPosition(
    p => onPos({ lat: p.coords.latitude, lng: p.coords.longitude, heading: p.coords.heading }),
    e => onErr && onErr(e), { enableHighAccuracy: true, maximumAge: 5000 })
  return () => navigator.geolocation.clearWatch(id)
}
