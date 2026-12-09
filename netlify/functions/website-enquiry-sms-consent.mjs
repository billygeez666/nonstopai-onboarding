import {
  normaliseWebsiteSmsMobile,
  WEBSITE_SMS_CONSENT_VERSION,
  WEBSITE_SMS_CONSENT_WORDING,
} from '../../src/lib/websiteSmsConsent.js'

export function buildConsentEvidence(data, recordedAt) {
  if (!data || (data['form-name'] && data['form-name'] !== 'service-enquiry') ||
      data.service !== 'Website Machine' || data.sms_opt_in !== WEBSITE_SMS_CONSENT_VERSION ||
      data['bot-field'] ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(data.sms_opt_in_ref ?? '')) {
    return null
  }
  const mobile = normaliseWebsiteSmsMobile(data.phone)
  if (!mobile) return null
  return {
    id: data.sms_opt_in_ref.toLowerCase(),
    source: 'website_enquiry_sms_opt_in',
    lead_status: 'new',
    caller_phone: mobile,
    callback_requested: false,
    // Keep callback/voice triggers dormant. Existing Netlify notification retains the full enquiry.
    raw_payload: {
      sms_opt_in: {
        disposition: 'pending_manual_review',
        version: WEBSITE_SMS_CONSENT_VERSION,
        wording: WEBSITE_SMS_CONSENT_WORDING,
        recorded_at: recordedAt,
        channel: 'sms',
        scope: 'website_machine_99',
        source_form: 'service-enquiry',
      },
    },
  }
}

// Netlify invokes this event only for verified Form submissions, with a platform-verified JWS.
// It is not a callable public API and does not mint a sendable pd_consent_records entry.
export default {
  async formSubmitted(event) {
    // Netlify's CONTEXT is build-only. Use a production-context-only runtime switch.
    if (process.env.SITE_ID !== '4a307b70-9085-44cc-9419-3cb02b0def1d' ||
        process.env.WEBSITE_ENQUIRY_CRM_WRITES !== 'enabled') return
    const record = buildConsentEvidence(event?.data, new Date().toISOString())
    if (!record) return
    const origin = process.env.SUPABASE_URL
    const key = process.env.WEBSITE_ENQUIRY_CRM_SERVICE_ROLE_KEY
    if (!origin || !key) throw new Error('Website enquiry consent CRM configuration missing')
    // Prevent a mistaken preview/staging database URL from routing production consent elsewhere.
    if (new URL(origin).origin !== 'https://lqywsbqctoydtdqvjzzw.supabase.co') {
      throw new Error('Website enquiry consent CRM destination mismatch')
    }
    const res = await fetch(new URL('/rest/v1/wm_inbound_enquiries?on_conflict=id', origin), {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=ignore-duplicates,return=minimal',
      },
      body: JSON.stringify(record),
    })
    if (!res.ok) throw new Error(`Website enquiry consent CRM write failed (${res.status})`)
  },
}
