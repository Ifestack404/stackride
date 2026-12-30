// SMS OTP via Termii (preferred, Nigeria) or Twilio Verify. Server-only keys.
// POST {action:'send',phone} -> {configured,provider,pinId} | 501 demo fallback
// POST {action:'verify',phone,pinId,code} -> {verified}
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'POST only' })
  const { action, phone, pinId, code } = req.body || {}
  const to = String(phone || '').replace(/[^\d+]/g, '')
  if (!/^\+?\d{10,15}$/.test(to)) return res.status(400).json({ configured: true, message: 'Enter a valid phone number with country code, e.g. +234…' })
  const termii = process.env.TERMII_API_KEY
  const twilio = process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VERIFY_SERVICE_SID
  if (!termii && !twilio) return res.status(501).json({ configured: false, demo: true, message: 'SMS provider not configured — demo OTP flow.' })
  try {
    if (termii) {
      const base = (process.env.TERMII_BASE_URL || 'https://api.ng.termii.com').replace(/\/$/, '')
      if (action === 'send') {
        const r = await fetch(base + '/api/sms/otp/send', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ api_key: termii, message_type: 'NUMERIC', to: to.replace(/^\+/, ''),
            from: process.env.TERMII_SENDER_ID || 'StackRide', channel: 'generic', pin_attempts: 3,
            pin_time_to_live: 5, pin_length: 6, pin_placeholder: '< 123456 >',
            message_text: 'Your StackRide verification code is < 123456 >. It expires in 5 minutes.', pin_type: 'NUMERIC' }) })
        const j = await r.json().catch(() => ({}))
        if (!r.ok || !j.pinId) return res.status(502).json({ configured: true, message: j.message || 'Termii could not send the code.' })
        return res.status(200).json({ configured: true, provider: 'Termii', pinId: j.pinId })
      }
      if (action === 'verify') {
        const r = await fetch(base + '/api/sms/otp/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ api_key: termii, pin_id: pinId, pin: String(code || '') }) })
        const j = await r.json().catch(() => ({}))
        return res.status(200).json({ configured: true, provider: 'Termii', verified: j.verified === true || j.verified === 'True' })
      }
    }
    // Twilio Verify
    const auth = Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64')
    const svc = process.env.TWILIO_VERIFY_SERVICE_SID
    const form = new URLSearchParams(action === 'send' ? { To: to, Channel: 'sms' } : { To: to, Code: String(code || '') })
    const path = action === 'send' ? 'Verifications' : 'VerificationCheck'
    const r = await fetch(`https://verify.twilio.com/v2/Services/${svc}/${path}`, { method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form })
    const j = await r.json().catch(() => ({}))
    if (action === 'send') {
      if (!r.ok) return res.status(502).json({ configured: true, message: j.message || 'Twilio could not send the code.' })
      return res.status(200).json({ configured: true, provider: 'Twilio Verify', pinId: j.sid || 'twilio' })
    }
    return res.status(200).json({ configured: true, provider: 'Twilio Verify', verified: j.status === 'approved' })
  } catch { return res.status(502).json({ configured: true, message: 'SMS provider unreachable. Try again.' }) }
}
