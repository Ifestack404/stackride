// Email receipts via Resend or SendGrid. Server-only keys.
// POST {to,subject,html,text} -> {configured,provider,id} | 501 graceful
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'POST only' })
  const { to, subject, html, text } = req.body || {}
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(to || ''))) return res.status(400).json({ configured: true, message: 'Valid recipient email required.' })
  const from = process.env.EMAIL_FROM || 'StackRide <onboarding@resend.dev>'
  const subj = String(subject || 'Your StackRide receipt').slice(0, 150)
  const bodyHtml = String(html || '').slice(0, 20000) || `<p>${String(text || '').slice(0, 5000)}</p>`
  try {
    if (process.env.RESEND_API_KEY) {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [to], subject: subj, html: bodyHtml, text: String(text || '').slice(0, 5000) }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) return res.status(502).json({ configured: true, message: j.message || 'Resend could not send.' })
      return res.status(200).json({ configured: true, provider: 'Resend', id: j.id || null })
    }
    if (process.env.SENDGRID_API_KEY) {
      const m = from.match(/<([^>]+)>/); const fromEmail = m ? m[1] : from
      const r = await fetch('https://api.sendgrid.com/v3/mail/send', { method: 'POST',
        headers: { Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ personalizations: [{ to: [{ email: to }] }], from: { email: fromEmail, name: 'StackRide' },
          subject: subj, content: [{ type: 'text/html', value: bodyHtml }] }) })
      if (!r.ok) return res.status(502).json({ configured: true, message: 'SendGrid could not send (check verified sender).' })
      return res.status(200).json({ configured: true, provider: 'SendGrid', id: r.headers.get('x-message-id') })
    }
    return res.status(501).json({ configured: false, message: 'Email provider not configured — add RESEND_API_KEY or SENDGRID_API_KEY in Vercel.' })
  } catch { return res.status(502).json({ configured: true, message: 'Email provider unreachable.' }) }
}
