// Driver KYC via VerifyMe/QoreID or Smile ID. Server-only keys.
// POST {fullName,phone,email,idType:'nin'|'drivers_license'|'bvn',idNumber,consent:true}
// -> {configured,provider,status:'pending'|'verified'|'failed',reference} | 501 demo
// NOTE: VerifyMe/QoreID exact path is issued with your approved account docs;
// override with VERIFYME_VERIFY_PATH if yours differs. ID numbers are never
// stored by this function or returned to the browser.
import crypto from 'crypto'
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'POST only' })
  const { fullName, phone, email, idType, idNumber, consent } = req.body || {}
  if (!consent) return res.status(400).json({ configured: true, message: 'Driver consent is required for KYC.' })
  if (!fullName || !idType || !/^[A-Za-z0-9-]{6,24}$/.test(String(idNumber || '')))
    return res.status(400).json({ configured: true, message: 'Full name, ID type and a valid ID number are required.' })
  const reference = 'KYC-' + Date.now().toString(36).toUpperCase()
  try {
    if (process.env.VERIFYME_API_KEY) {
      const base = (process.env.VERIFYME_BASE_URL || 'https://api.qoreid.com').replace(/\/$/, '')
      const path = (process.env.VERIFYME_VERIFY_PATH || `/v1/ng/identities/${idType === 'drivers_license' ? 'drivers-license' : idType}/${encodeURIComponent(idNumber)}`)
      const r = await fetch(base + path, { method: 'POST',
        headers: { Authorization: `Bearer ${process.env.VERIFYME_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstname: String(fullName).split(' ')[0], lastname: String(fullName).split(' ').slice(1).join(' ') || '-',
          phone, email, reference }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) return res.status(502).json({ configured: true, provider: 'VerifyMe/QoreID', status: 'failed', reference,
        message: 'KYC provider rejected the check — confirm endpoint/plan in your VerifyMe docs.' })
      const s = JSON.stringify(j).toLowerCase()
      return res.status(200).json({ configured: true, provider: 'VerifyMe/QoreID', reference,
        status: /verified|match|success/.test(s) ? 'verified' : 'pending' })
    }
    if (process.env.SMILE_PARTNER_ID && process.env.SMILE_API_KEY) {
      const partnerId = String(process.env.SMILE_PARTNER_ID).replace(/^0+(?=\d)/, '')
      const host = process.env.SMILE_ENVIRONMENT === 'production' ? 'https://api.smileidentity.com' : 'https://testapi.smileidentity.com'
      const timestamp = new Date().toISOString()
      const signature = crypto.createHmac('sha256', process.env.SMILE_API_KEY)
        .update(timestamp + partnerId + 'sid_request').digest('base64')
      const smileType = { nin: 'NIN', bvn: 'BVN', drivers_license: 'DRIVERS_LICENSE' }[idType] || 'NIN'
      const r = await fetch(host + '/v1/id_verification', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ partner_id: partnerId, timestamp, signature,
          partner_params: { job_id: reference, user_id: phone || email || reference, job_type: 5 },
          id_info: { country: 'NG', id_type: smileType, id_number: idNumber,
            first_name: String(fullName).split(' ')[0], last_name: String(fullName).split(' ').slice(1).join(' ') || '-',
            phone_number: phone, email },
          consent_information: { consent_granted_date: timestamp, personal_details: true, contact_information: true, document_information: true } }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) return res.status(502).json({ configured: true, provider: 'Smile ID', status: 'failed', reference,
        message: 'Smile ID rejected the check — confirm partner/API key and environment.' })
      const code = String(j.ResultCode || j.result_code || '')
      return res.status(200).json({ configured: true, provider: 'Smile ID', reference,
        status: ['1012', '0810'].includes(code) ? 'verified' : 'pending' })
    }
    return res.status(501).json({ configured: false, demo: true, status: 'pending', reference,
      message: 'KYC provider not configured — demo pending review.' })
  } catch { return res.status(502).json({ configured: true, status: 'failed', reference, message: 'KYC provider unreachable.' }) }
}
