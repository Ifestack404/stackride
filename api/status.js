// Integration status: booleans only, never key values.
export default function handler(req, res) {
  const e = process.env
  res.status(200).json({
    configured: true,
    server: {
      googleMaps: Boolean(e.GOOGLE_MAPS_SERVER_KEY),
      mapbox: Boolean(e.MAPBOX_TOKEN),
      termii: Boolean(e.TERMII_API_KEY),
      twilio: Boolean(e.TWILIO_ACCOUNT_SID && e.TWILIO_AUTH_TOKEN && e.TWILIO_VERIFY_SERVICE_SID),
      resend: Boolean(e.RESEND_API_KEY),
      sendgrid: Boolean(e.SENDGRID_API_KEY),
      verifyme: Boolean(e.VERIFYME_API_KEY),
      smileId: Boolean(e.SMILE_PARTNER_ID && e.SMILE_API_KEY),
      paystack: Boolean(e.PAYSTACK_SECRET_KEY),
      paystackLivePayouts: e.PAYSTACK_ALLOW_LIVE_PAYOUTS === 'true',
    },
  })
}
