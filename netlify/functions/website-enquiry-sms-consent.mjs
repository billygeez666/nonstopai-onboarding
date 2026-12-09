import { createPrivateKey, sign } from 'node:crypto'
import { normaliseWebsiteSmsMobile, WEBSITE_SMS_CONSENT_VERSION } from '../../src/lib/websiteSmsConsent.js'

const FUNCTION_URL = 'https://lqywsbqctoydtdqvjzzw.supabase.co/functions/v1/website-enquiry-sms-consent'
const SCOPE = 'nonstopai.website-sms-opt-in.v1'

export function buildConsentSubmission(data) {
  if (!data || (data['form-name'] && data['form-name'] !== 'service-enquiry') ||
      data.service !== 'Website Machine' || data.sms_opt_in !== WEBSITE_SMS_CONSENT_VERSION ||
      data['bot-field'] || typeof data.sms_opt_in_ref !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(data.sms_opt_in_ref)) return null
  const mobile = normaliseWebsiteSmsMobile(data.phone)
  return mobile ? { id: data.sms_opt_in_ref.toLowerCase(), mobile } : null
}

export function signedConsentBody(record, key, timestamp = String(Date.now())) {
  const body = JSON.stringify(record)
  const privateKey = createPrivateKey({ key: Buffer.from(key, 'base64'), format: 'der', type: 'pkcs8' })
  const signature = sign(null, Buffer.from(SCOPE + '\n' + timestamp + '\n' + body), privateKey).toString('base64')
  return { body, headers: {
    'Content-Type': 'application/json',
    'x-nsai-time': timestamp,
    'x-nsai-signature': signature,
  } }
}

// Netlify invokes this event only after platform verification of the form submission JWS.
export default {
  async formSubmitted(event) {
    if (process.env.SITE_ID !== '4a307b70-9085-44cc-9419-3cb02b0def1d' ||
        process.env.WEBSITE_ENQUIRY_CRM_WRITES !== 'enabled') return
    const record = buildConsentSubmission(event?.data)
    if (!record) return
    const key = process.env.WEBSITE_ENQUIRY_CRM_SIGNING_KEY
    if (!key) throw new Error('Website enquiry consent CRM signing key missing')
    const result = await fetch(FUNCTION_URL, { method: 'POST', ...signedConsentBody(record, key) })
    if (!result.ok) throw new Error('Website enquiry consent CRM write failed (' + result.status + ')')
  },
}
