// Paystack Inline checkout (client) + server verification.
// Only the PUBLIC key belongs here (VITE_PAYSTACK_PUBLIC_KEY, pk_test_… in
// test mode). The secret key lives in Vercel server env as
// PAYSTACK_SECRET_KEY and is used only by api/paystack-verify.js — it must
// never reach the browser. Wallet credit / ride payment is only applied
// after the server confirms status=success with matching amount + currency.
import { getSupabase } from './supabase.js'

const publicKey = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY
export const paystackConfigured = Boolean(publicKey)
export const paystackTestMode = Boolean(publicKey && publicKey.startsWith('pk_test_'))

let scriptPromise = null
function loadInline() {
  if (window.PaystackPop) return Promise.resolve(window.PaystackPop)
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'https://js.paystack.co/v1/inline.js'
      s.onload = () => window.PaystackPop ? resolve(window.PaystackPop) : reject(new Error('Paystack failed to load'))
      s.onerror = () => { scriptPromise = null; reject(new Error('Paystack failed to load — check your connection')) }
      document.head.appendChild(s)
    })
  }
  return scriptPromise
}

export const makeReference = prefix =>
  `SR-${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`.toUpperCase()

function openCheckout({ email, amountNgn, reference, metadata }) {
  return new Promise(async (resolve, reject) => {
    try {
      const PaystackPop = await loadInline()
      const handler = PaystackPop.setup({
        key: publicKey,
        email,
        amount: Math.round(amountNgn) * 100, // kobo
        currency: 'NGN',
        // All Paystack channels: card, bank transfer, USSD, bank, QR,
        // mobile money and EFT (each shows where Paystack/account supports it).
        channels: ['card', 'bank_transfer', 'ussd', 'bank', 'qr', 'mobile_money', 'eft'],
        ref: reference,
        metadata: { custom_fields: Object.entries(metadata || {}).map(([display_name, value]) => ({ display_name, variable_name: display_name.toLowerCase().replace(/\s+/g, '_'), value: String(value) })) },
        callback: response => resolve(response.reference || reference),
        onClose: () => reject(new Error('Checkout closed — no charge made. You can retry anytime.')),
      })
      handler.openIframe()
    } catch (e) { reject(e) }
  })
}

export async function verifyPayment(reference) {
  let res
  try {
    res = await fetch('/api/paystack-verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference }),
    })
  } catch {
    throw new Error('Could not reach the payment verifier. Keep your reference: ' + reference)
  }
  const data = await res.json().catch(() => ({}))
  if (res.status === 501 || data.configured === false) {
    throw new Error('Payments are not configured yet on the server (missing PAYSTACK_SECRET_KEY). Your reference: ' + reference)
  }
  if (!res.ok) throw new Error(data.message || 'Payment verification failed. Keep your reference: ' + reference)
  return data
}

// Full flow: open Inline checkout -> verify server-side -> only return
// success when Paystack confirms status, exact amount and NGN currency.
export async function payWithPaystack({ email, amountNgn, purpose, metadata }) {
  if (!paystackConfigured) {
    throw new Error('Paystack is not configured yet — add VITE_PAYSTACK_PUBLIC_KEY (pk_test_…) in Vercel and redeploy. Wallet/cash still work.')
  }
  const reference = makeReference(purpose === 'wallet' ? 'WALLET' : 'RIDE')
  const ref = await openCheckout({ email: email || 'rider@stackride.demo', amountNgn, reference, metadata: { purpose, ...metadata } })
  const v = await verifyPayment(ref)
  if (v.status !== 'success') throw new Error('Payment was not successful (status: ' + v.status + '). Reference: ' + ref)
  if (v.currency !== 'NGN' || v.amountKobo !== Math.round(amountNgn) * 100) {
    throw new Error('Payment amount/currency mismatch — not credited. Keep your reference: ' + ref)
  }
  const record = {
    reference: v.reference, purpose, amountNgn: Math.round(amountNgn),
    channel: v.channel || 'paystack', status: 'success',
    paidAt: v.paidAt || new Date().toISOString(), testMode: paystackTestMode,
  }
  // Best-effort cloud record when signed in (payments table + RLS).
  const supabase = await getSupabase()
  if (supabase) {
    try {
      const { data } = await supabase.auth.getUser()
      if (data?.user) {
        await supabase.from('payments').insert({
          user_id: data.user.id, reference: record.reference, purpose,
          amount_ngn: record.amountNgn, currency: 'NGN', channel: record.channel,
          status: 'success', paid_at: record.paidAt,
        })
      }
    } catch { /* local history still saved by caller */ }
  }
  return record
}
