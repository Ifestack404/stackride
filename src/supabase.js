// Supabase client is code-split: @supabase/supabase-js only downloads when
// first needed (idle after first paint / sign-in / payment), not in the
// initial bundle.
const url = import.meta.env.VITE_SUPABASE_URL
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY
export const supabaseReady = Boolean(url && anon)
let clientPromise = null
export function getSupabase() {
  if (!supabaseReady) return Promise.resolve(null)
  if (!clientPromise) clientPromise = import('@supabase/supabase-js').then(m => m.createClient(url, anon))
  return clientPromise
}

const normRole = r => (r === 'driver' ? 'driver' : 'rider')

// Read the saved Rider/Driver role from public.profiles (null if none yet
// or the role column migration has not been run).
export async function fetchProfileRole(supabase, userId) {
  if (!supabase || !userId) return null
  try {
    const { data, error } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle()
    if (error || !data?.role) return null
    return normRole(data.role)
  } catch { return null }
}

// Persist role to public.profiles + auth metadata. Graceful before the
// role-column migration (supabase/role-schema.sql) is run: retries the
// profile upsert without role so sign-in never breaks; the role still
// lives in local storage and auth metadata meanwhile.
export async function syncProfileRole(supabase, user, role) {
  if (!supabase || !user?.id) return false
  const r = normRole(role)
  const base = {
    id: user.id,
    display_name: user.user_metadata?.full_name || user.email || null,
    avatar_url: user.user_metadata?.avatar_url || null,
  }
  try {
    let { error } = await supabase.from('profiles').upsert({ ...base, role: r }, { onConflict: 'id' })
    if (error) ({ error } = await supabase.from('profiles').upsert(base, { onConflict: 'id' }))
    try { await supabase.auth.updateUser({ data: { role: r } }) } catch {}
    return !error
  } catch { return false }
}

// Full profile management: fetch/sync public.profiles + avatar storage.
// Graceful before supabase/profile-schema.sql is run: full upsert retries
// with base columns only, so saving never breaks (local copy still saved).
export async function fetchProfile(supabase, userId) {
  if (!supabase || !userId) return null
  try {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
    return error ? null : data
  } catch { return null }
}
export async function syncProfile(supabase, user, p) {
  if (!supabase || !user?.id) return false
  const row = {
    id: user.id,
    display_name: p.name || user.user_metadata?.full_name || null,
    avatar_url: p.avatar && !p.avatar.startsWith('data:') ? p.avatar : (user.user_metadata?.avatar_url || null),
    phone: p.phone || null,
    phone_verified: Boolean(p.phoneVerified),
    role: normRole(p.role),
    bio: p.bio || null,
    home_address: p.home || null,
    work_address: p.work || null,
    emergency_contact: { name: p.emergencyName || '', phone: p.emergencyPhone || '' },
    preferences: {
      language: p.language || 'en', currency: p.currency || 'NGN', units: p.units || 'km',
      notifications: p.notifications || {}, paymentMethod: p.paymentMethod || 'wallet',
    },
    driver_profile: p.driver ? { ...p.driver, licence: p.driver.licence ? '••' + String(p.driver.licence).slice(-4) : '' } : {},
    updated_at: new Date().toISOString(),
  }
  try {
    let { error } = await supabase.from('profiles').upsert(row, { onConflict: 'id' })
    if (error) {
      const base = { id: row.id, display_name: row.display_name, avatar_url: row.avatar_url, phone: row.phone, role: row.role }
      ;({ error } = await supabase.from('profiles').upsert(base, { onConflict: 'id' }))
      if (error) {
        const minimal = { id: row.id, display_name: row.display_name, avatar_url: row.avatar_url, phone: row.phone }
        ;({ error } = await supabase.from('profiles').upsert(minimal, { onConflict: 'id' }))
      }
    }
    try {
      await supabase.auth.updateUser({ data: { role: row.role, full_name: row.display_name || undefined, avatar_url: row.avatar_url || undefined } })
    } catch {}
    return !error
  } catch { return false }
}
// Upload cropped avatar Blob to the public `avatars` bucket (own folder).
// Returns public URL, or null before profile-schema.sql creates the bucket.
export async function uploadAvatar(supabase, userId, blob) {
  if (!supabase || !userId || !blob) return null
  try {
    const path = userId + '/avatar.jpg'
    const { error } = await supabase.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg' })
    if (error) return null
    const { data } = supabase.storage.from('avatars').getPublicUrl(path)
    return data?.publicUrl ? data.publicUrl + '?v=' + Date.now() : null
  } catch { return null }
}
export async function removeAvatarFile(supabase, userId) {
  if (!supabase || !userId) return
  try { await supabase.storage.from('avatars').remove([userId + '/avatar.jpg']) } catch {}
}
