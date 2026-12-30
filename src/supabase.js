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
