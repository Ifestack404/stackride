// Paystack split payments + driver payouts. Server-only secret key.
// POST {action:'create-subaccount',businessName,bankCode,accountNumber,percentageCharge}
// POST {action:'create-split',name,subaccounts:[{subaccount,share}]}
// POST {action:'payout',name,bankCode,accountNumber,amountNgn,reason}
// Live-money payouts are blocked unless PAYSTACK_ALLOW_LIVE_PAYOUTS=true AND
// Paystack compliance/live mode is approved. Test mode (sk_test_) is safe.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'POST only' })
  const secret = process.env.PAYSTACK_SECRET_KEY
  if (!secret) return res.status(501).json({ configured: false, demo: true,
    message: 'Paystack not configured — payout queued as demo. Add PAYSTACK_SECRET_KEY (sk_test_) in Vercel.' })
  const testMode = secret.startsWith('sk_test_')
  const { action } = req.body || {}
  const call = async (path, body) => {
    const r = await fetch('https://api.paystack.co' + path, { method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json().catch(() => ({}))
    return { ok: r.ok && j.status, j }
  }
  try {
    if (action === 'create-subaccount') {
      const { businessName, bankCode, accountNumber, percentageCharge } = req.body
      if (!businessName || !bankCode || !/^\d{10}$/.test(String(accountNumber || '')))
        return res.status(400).json({ configured: true, message: 'Business name, bank code and 10-digit account number required.' })
      const { ok, j } = await call('/subaccount', { business_name: businessName, settlement_bank: bankCode,
        account_number: accountNumber, percentage_charge: Number(percentageCharge ?? 20) })
      if (!ok) return res.status(502).json({ configured: true, testMode, message: j.message || 'Subaccount creation failed.' })
      return res.status(200).json({ configured: true, testMode, subaccountCode: j.data.subaccount_code })
    }
    if (action === 'create-split') {
      const { name, subaccounts } = req.body
      if (!name || !Array.isArray(subaccounts) || !subaccounts.length)
        return res.status(400).json({ configured: true, message: 'Split name and subaccounts required.' })
      const { ok, j } = await call('/split', { name, type: 'percentage', currency: 'NGN',
        subaccounts: subaccounts.map(s => ({ subaccount: s.subaccount, share: Number(s.share) })),
        bearer_type: 'account' })
      if (!ok) return res.status(502).json({ configured: true, testMode, message: j.message || 'Split creation failed.' })
      return res.status(200).json({ configured: true, testMode, splitCode: j.data.split_code })
    }
    if (action === 'payout') {
      const { name, bankCode, accountNumber, amountNgn, reason } = req.body
      if (!name || !bankCode || !/^\d{10}$/.test(String(accountNumber || '')) || !(Number(amountNgn) >= 100))
        return res.status(400).json({ configured: true, message: 'Name, bank code, 10-digit account and amount ≥ ₦100 required.' })
      if (!testMode && process.env.PAYSTACK_ALLOW_LIVE_PAYOUTS !== 'true')
        return res.status(403).json({ configured: true, testMode, message: 'Live payouts blocked: complete Paystack compliance, then set PAYSTACK_ALLOW_LIVE_PAYOUTS=true.' })
      const rec = await call('/transferrecipient', { type: 'nuban', name, account_number: accountNumber,
        bank_code: bankCode, currency: 'NGN' })
      if (!rec.ok) return res.status(502).json({ configured: true, testMode, message: rec.j.message || 'Could not create transfer recipient.' })
      const reference = 'SR-PAYOUT-' + Date.now().toString(36).toUpperCase()
      const tr = await call('/transfer', { source: 'balance', amount: Math.round(Number(amountNgn)) * 100,
        recipient: rec.j.data.recipient_code, reason: reason || 'StackRide driver payout', reference })
      if (!tr.ok) return res.status(502).json({ configured: true, testMode, reference, message: tr.j.message || 'Transfer failed (check balance/OTP settings).' })
      return res.status(200).json({ configured: true, testMode, reference, status: tr.j.data.status })
    }
    return res.status(400).json({ configured: true, message: 'Unknown action' })
  } catch { return res.status(502).json({ configured: true, message: 'Paystack unreachable.' }) }
}
