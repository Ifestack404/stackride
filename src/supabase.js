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
