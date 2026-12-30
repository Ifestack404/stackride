// Vercel serverless function: verify a Paystack transaction server-side.
// PAYSTACK_SECRET_KEY is a server-only env var (Vercel -> Settings ->
// Environment Variables). It is never sent to the browser.
// POST { reference }  (or GET ?reference=...)
// -> { configured, status, amountKobo, currency, email, reference, channel, paidAt }
export default async function handler(req, res) {
  const secret = process.env.PAYSTACK_SECRET_KEY
  if (!secret) {
    return res.status(501).json({ configured: false, message: 'Payments are not configured yet (PAYSTACK_SECRET_KEY missing).' })
  }
  const reference = (req.method === 'POST' ? req.body?.reference : req.query?.reference || '').toString().trim()
  if (!/^[A-Za-z0-9\-._=]{6,100}$/.test(reference)) {
    return res.status(400).json({ configured: true, message: 'Invalid transaction reference.' })
  }
  try {
    const r = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secret}`, 'Cache-Control': 'no-cache' },
    })
    const body = await r.json().catch(() => ({}))
    if (!r.ok || !body.status || !body.data) {
      return res.status(502).json({ configured: true, message: body.message || 'Paystack could not verify this reference.' })
    }
    const d = body.data
    return res.status(200).json({
      configured: true,
      status: d.status, // 'success' | 'failed' | 'abandoned' | ...
      amountKobo: d.amount,
      currency: d.currency,
      email: d.customer?.email || null,
      reference: d.reference,
      channel: d.channel || null,
      paidAt: d.paid_at || null,
    })
  } catch {
    return res.status(502).json({ configured: true, message: 'Could not reach Paystack to verify. Try again.' })
  }
}
